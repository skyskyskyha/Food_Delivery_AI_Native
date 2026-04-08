import { useEffect, useState } from "react";
import { api, setStoredAuthToken } from "../services/api";

const initialLoginForm = {
  identifier: "",
  password: "",
  captchaText: "",
};

const initialRegisterForm = {
  role: "customer",
  email: "",
  username: "",
  password: "",
  captchaText: "",
};

export function AuthPanel({ account, onAccountChange }) {
  const [mode, setMode] = useState("login");
  const [captcha, setCaptcha] = useState(null);
  const [testAccounts, setTestAccounts] = useState([]);
  const [selectedTestAccount, setSelectedTestAccount] = useState("");
  const [loginForm, setLoginForm] = useState(initialLoginForm);
  const [registerForm, setRegisterForm] = useState(initialRegisterForm);
  const [feedback, setFeedback] = useState(null);
  const [busy, setBusy] = useState(false);
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);

  async function refreshCaptcha() {
    const data = await api.getCaptcha();
    setCaptcha(data);
  }

  async function loadTestAccounts() {
    const data = await api.getTestAccounts();
    setTestAccounts(data.accounts || []);
  }

  useEffect(() => {
    Promise.all([refreshCaptcha(), loadTestAccounts()]).catch(console.error);
  }, []);

  function updateLoginForm(field, value) {
    setLoginForm((current) => ({ ...current, [field]: value }));
  }

  function updateRegisterForm(field, value) {
    setRegisterForm((current) => ({ ...current, [field]: value }));
  }

  function applyTestAccount(identifier) {
    setSelectedTestAccount(identifier);
    const accountItem = testAccounts.find(
      (item) => item.username === identifier || item.email === identifier
    );

    if (!accountItem) {
      return;
    }

    setLoginForm((current) => ({
      ...current,
      identifier: accountItem.email,
      password: accountItem.password,
    }));
  }

  async function handleLogin(event) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);

    try {
      const result = await api.login({
        identifier: loginForm.identifier,
        password: loginForm.password,
        captchaId: captcha?.captchaId,
        captchaText: loginForm.captchaText,
      });
      setStoredAuthToken(result.token);
      setLoginForm(initialLoginForm);
      setShowLoginPassword(false);
      onAccountChange?.(result.account);
      setFeedback({
        type: "success",
        message: `登录成功，当前账号角色：${result.account.role === "merchant" ? "商家" : "用户"}`,
      });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "登录失败" });
    } finally {
      await refreshCaptcha().catch(console.error);
      setLoginForm((current) => ({ ...current, captchaText: "" }));
      setBusy(false);
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);

    try {
      const result = await api.register({
        role: registerForm.role,
        email: registerForm.email,
        username: registerForm.username,
        password: registerForm.password,
        captchaId: captcha?.captchaId,
        captchaText: registerForm.captchaText,
      });
      setStoredAuthToken(result.token);
      setRegisterForm(initialRegisterForm);
      setShowRegisterPassword(false);
      onAccountChange?.(result.account);
      setFeedback({
        type: "success",
        message: `注册成功，当前账号角色：${result.account.role === "merchant" ? "商家" : "用户"}`,
      });
    } catch (error) {
      setFeedback({ type: "error", message: error.message || "注册失败" });
    } finally {
      await refreshCaptcha().catch(console.error);
      setRegisterForm((current) => ({ ...current, captchaText: "" }));
      setBusy(false);
    }
  }

  async function handleLogout() {
    try {
      await api.logout();
    } catch (_error) {
      // Ignore logout errors for local auth cleanup.
    }
    setStoredAuthToken("");
    onAccountChange?.(null);
    setFeedback({ type: "success", message: "已退出当前账号。" });
  }

  return (
    <section className="panel auth-panel">
      <div className="panel-title">
        <div>
          <h3>账号登录与注册</h3>
          <span>未登录时只显示认证页；登录成功后会根据角色自动进入对应端口。</span>
        </div>
      </div>

      {account ? (
        <div className="auth-account-card">
          <div>
            <strong>{account.profile?.displayName || account.username}</strong>
            <p>
              {account.email} - {account.role === "merchant" ? "商家账号" : "用户账号"}
            </p>
          </div>
          <button className="pill" type="button" onClick={handleLogout}>
            退出登录
          </button>
        </div>
      ) : (
        <>
          <div className="pill-row auth-mode-row">
            <button
              className={`pill ${mode === "login" ? "active" : ""}`}
              type="button"
              onClick={() => setMode("login")}
            >
              登录
            </button>
            <button
              className={`pill ${mode === "register" ? "active" : ""}`}
              type="button"
              onClick={() => setMode("register")}
            >
              注册
            </button>
          </div>

          {mode === "login" ? (
            <form className="auth-form" onSubmit={handleLogin}>
              <label className="form-label">
                测试账号快捷选择
                <select
                  value={selectedTestAccount}
                  onChange={(event) => applyTestAccount(event.target.value)}
                >
                  <option value="">选择一个默认测试账号</option>
                  {testAccounts.map((item) => (
                    <option key={item.username} value={item.username}>
                      {item.role === "merchant" ? "商家" : "用户"} - {item.username}
                    </option>
                  ))}
                </select>
              </label>
              <label className="form-label">
                邮箱或账号名
                <input
                  value={loginForm.identifier}
                  onChange={(event) => updateLoginForm("identifier", event.target.value)}
                  placeholder="输入邮箱或账号名"
                />
              </label>
              <label className="form-label">
                密码
                <div className="password-row">
                  <input
                    type={showLoginPassword ? "text" : "password"}
                    value={loginForm.password}
                    onChange={(event) => updateLoginForm("password", event.target.value)}
                    placeholder="输入密码"
                  />
                  <button
                    className="pill password-toggle"
                    type="button"
                    onClick={() => setShowLoginPassword((current) => !current)}
                  >
                    {showLoginPassword ? "隐藏" : "显示"}
                  </button>
                </div>
              </label>
              <div className="captcha-row">
                <div
                  className="captcha-box"
                  dangerouslySetInnerHTML={{ __html: captcha?.imageSvg || "" }}
                />
                <button className="pill" type="button" onClick={refreshCaptcha}>
                  刷新验证码
                </button>
              </div>
              <label className="form-label">
                图片验证码
                <input
                  value={loginForm.captchaText}
                  onChange={(event) => updateLoginForm("captchaText", event.target.value)}
                  placeholder="输入图中的字符"
                />
              </label>
              <button className="primary-button" type="submit" disabled={busy}>
                {busy ? "登录中..." : "登录"}
              </button>
            </form>
          ) : (
            <form className="auth-form" onSubmit={handleRegister}>
              <label className="form-label">
                账号类型
                <select
                  value={registerForm.role}
                  onChange={(event) => updateRegisterForm("role", event.target.value)}
                >
                  <option value="customer">用户</option>
                  <option value="merchant">商家</option>
                </select>
              </label>
              <label className="form-label">
                邮箱
                <input
                  value={registerForm.email}
                  onChange={(event) => updateRegisterForm("email", event.target.value)}
                  placeholder="输入邮箱"
                />
              </label>
              <label className="form-label">
                账号名
                <input
                  value={registerForm.username}
                  onChange={(event) => updateRegisterForm("username", event.target.value)}
                  placeholder="输入账号名"
                />
              </label>
              <label className="form-label">
                密码
                <div className="password-row">
                  <input
                    type={showRegisterPassword ? "text" : "password"}
                    value={registerForm.password}
                    onChange={(event) => updateRegisterForm("password", event.target.value)}
                    placeholder="至少 6 位"
                  />
                  <button
                    className="pill password-toggle"
                    type="button"
                    onClick={() => setShowRegisterPassword((current) => !current)}
                  >
                    {showRegisterPassword ? "隐藏" : "显示"}
                  </button>
                </div>
              </label>
              <div className="captcha-row">
                <div
                  className="captcha-box"
                  dangerouslySetInnerHTML={{ __html: captcha?.imageSvg || "" }}
                />
                <button className="pill" type="button" onClick={refreshCaptcha}>
                  刷新验证码
                </button>
              </div>
              <label className="form-label">
                图片验证码
                <input
                  value={registerForm.captchaText}
                  onChange={(event) => updateRegisterForm("captchaText", event.target.value)}
                  placeholder="输入图中的字符"
                />
              </label>
              <button className="primary-button" type="submit" disabled={busy}>
                {busy ? "注册中..." : "注册"}
              </button>
            </form>
          )}
        </>
      )}

      {feedback ? (
        <div className={`result-box ${feedback.type === "error" ? "result-box-error" : "result-box-success"}`}>
          <strong>{feedback.type === "error" ? "操作失败" : "操作成功"}</strong>
          <p>{feedback.message}</p>
        </div>
      ) : null}
    </section>
  );
}
