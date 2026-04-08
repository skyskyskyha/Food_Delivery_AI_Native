const crypto = require("crypto");
const { get, run, withTransaction } = require("../db");
const { seedAccounts, slugify } = require("../db/seed-data");
const { toNumber } = require("../lib/dataHelpers");

const captchaStore = new Map();

function hashPassword(password) {
  return crypto.createHash("sha256").update(String(password)).digest("hex");
}

function createSessionToken() {
  return crypto.randomBytes(24).toString("hex");
}

function createCaptchaValue(length = 4) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

function buildCaptchaSvg(text) {
  const chars = text.split("");
  const charSvg = chars
    .map((char, index) => {
      const x = 18 + index * 24;
      const y = 30 + (index % 2 === 0 ? 0 : 4);
      const rotate = index % 2 === 0 ? -8 : 10;
      return `<text x="${x}" y="${y}" transform="rotate(${rotate} ${x} ${y})">${char}</text>`;
    })
    .join("");

  const noise = Array.from({ length: 6 }, (_, index) => {
    const x1 = 10 + index * 18;
    const y1 = 8 + (index % 3) * 10;
    const x2 = x1 + 24;
    const y2 = 34 + ((index + 1) % 3) * 8;
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" />`;
  }).join("");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="140" height="44" viewBox="0 0 140 44" role="img" aria-label="captcha">
  <rect width="140" height="44" rx="10" fill="#fff7ef" />
  <g stroke="#f2b27d" stroke-width="1.5" opacity="0.9">${noise}</g>
  <g fill="#b6551c" font-family="Verdana, Arial, sans-serif" font-size="22" font-weight="700">${charSvg}</g>
</svg>`;
}

function issueCaptcha() {
  const captchaId = crypto.randomUUID();
  const text = createCaptchaValue();
  captchaStore.set(captchaId, {
    text,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });

  return {
    captchaId,
    imageSvg: buildCaptchaSvg(text),
  };
}

function verifyCaptcha(captchaId, captchaText) {
  const record = captchaStore.get(String(captchaId || ""));

  if (!record) {
    throw new Error("图片验证码已失效，请刷新后重试。");
  }

  captchaStore.delete(String(captchaId || ""));

  if (record.expiresAt < Date.now()) {
    throw new Error("图片验证码已过期，请刷新后重试。");
  }

  if (String(captchaText || "").trim().toUpperCase() !== record.text) {
    throw new Error("图片验证码错误。");
  }
}

function cleanupExpiredSessions() {
  run("DELETE FROM auth_sessions WHERE expires_at <= CURRENT_TIMESTAMP");
}

function getBearerToken(req) {
  const header = req.headers.authorization || "";
  if (!header.startsWith("Bearer ")) {
    return null;
  }
  return header.slice(7).trim();
}

function getCurrentAccount(req) {
  cleanupExpiredSessions();
  const token = getBearerToken(req);

  if (!token) {
    return null;
  }

  const session = get(
    `SELECT auth_sessions.account_id
     FROM auth_sessions
     WHERE auth_sessions.token = ?
       AND auth_sessions.expires_at > CURRENT_TIMESTAMP`,
    [token]
  );

  if (!session) {
    return null;
  }

  return get(
    `SELECT id, email, username, role, status, created_at
     FROM accounts
     WHERE id = ?`,
    [session.account_id]
  );
}

function buildAccountSummary(account) {
  if (!account) {
    return null;
  }

  if (account.role === "customer") {
    const profile = get(
      `SELECT id, name, email, wallet_balance, avatar_url
       FROM users
       WHERE account_id = ?`,
      [account.id]
    );

    return {
      id: toNumber(account.id),
      email: account.email,
      username: account.username,
      role: account.role,
      status: account.status,
      createdAt: account.created_at,
      profile: profile
        ? {
            id: toNumber(profile.id),
            displayName: profile.name,
            email: profile.email,
            walletBalance: toNumber(profile.wallet_balance),
            avatarUrl: profile.avatar_url,
          }
        : null,
    };
  }

  const merchant = get(
    `SELECT id, slug, name, support_phone
     FROM merchants
     WHERE account_id = ?`,
    [account.id]
  );

  return {
    id: toNumber(account.id),
    email: account.email,
    username: account.username,
    role: account.role,
    status: account.status,
    createdAt: account.created_at,
    profile: merchant
      ? {
          id: toNumber(merchant.id),
          merchantSlug: merchant.slug,
          displayName: merchant.name,
          supportPhone: merchant.support_phone,
        }
      : null,
  };
}

function registerAccount({ role, email, username, password, captchaId, captchaText }) {
  verifyCaptcha(captchaId, captchaText);

  if (!["customer", "merchant"].includes(role)) {
    throw new Error("账号类型不合法。");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("请输入有效邮箱地址。");
  }

  if (username.length < 3) {
    throw new Error("账号名至少需要 3 个字符。");
  }

  if (password.length < 6) {
    throw new Error("密码至少需要 6 位。");
  }

  if (get("SELECT id FROM accounts WHERE email = ?", [email])) {
    throw new Error("该邮箱已注册。");
  }

  if (get("SELECT id FROM accounts WHERE username = ?", [username])) {
    throw new Error("该账号名已存在。");
  }

  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

  const account = withTransaction(() => {
    const accountId = run(
      `INSERT INTO accounts (email, username, password_hash, role, status)
       VALUES (?, ?, ?, ?, 'ACTIVE')`,
      [email, username, hashPassword(password), role]
    ).lastInsertRowid;

    if (role === "customer") {
      run(
        `INSERT INTO users (account_id, name, email, wallet_balance, avatar_url)
         VALUES (?, ?, ?, 0, ?)`,
        [accountId, username, email, "/cartoon-chicken-avatar.svg"]
      );
    } else {
      const merchantSlug = slugify(`merchant-${username}-${accountId}`);
      run(
        `INSERT INTO merchants (account_id, slug, name, description, support_phone)
         VALUES (?, ?, ?, '', '')`,
        [accountId, merchantSlug, `${username} 商家账号`]
      );
    }

    run(
      `INSERT INTO auth_sessions (account_id, token, expires_at)
       VALUES (?, ?, ?)`,
      [accountId, token, expiresAt]
    );

    return get(
      `SELECT id, email, username, role, status, created_at
       FROM accounts
       WHERE id = ?`,
      [accountId]
    );
  });

  return {
    token,
    account: buildAccountSummary(account),
  };
}

function loginAccount({ identifier, password, captchaId, captchaText }) {
  verifyCaptcha(captchaId, captchaText);

  if (!identifier || !password) {
    throw new Error("请输入账号和密码。");
  }

  const normalizedIdentifier = String(identifier).trim().toLowerCase();
  const account = get(
    `SELECT id, email, username, password_hash, role, status, created_at
     FROM accounts
     WHERE LOWER(email) = ? OR LOWER(username) = ?`,
    [normalizedIdentifier, normalizedIdentifier]
  );

  if (!account || account.password_hash !== hashPassword(password)) {
    throw new Error("账号或密码错误。");
  }

  const token = createSessionToken();
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  run(
    `INSERT INTO auth_sessions (account_id, token, expires_at)
     VALUES (?, ?, ?)`,
    [account.id, token, expiresAt]
  );

  return {
    token,
    account: buildAccountSummary(account),
  };
}

function logoutToken(token) {
  run("DELETE FROM auth_sessions WHERE token = ?", [token]);
}

function listTestAccounts() {
  return seedAccounts.map((account) => ({
    username: account.username,
    email: account.email,
    role: account.role,
    password: account.password,
  }));
}

module.exports = {
  hashPassword,
  issueCaptcha,
  getBearerToken,
  getCurrentAccount,
  buildAccountSummary,
  registerAccount,
  loginAccount,
  logoutToken,
  listTestAccounts,
};
