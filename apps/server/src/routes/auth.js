const express = require("express");
const { requireAuth } = require("../middleware/auth");
const {
  issueCaptcha,
  listTestAccounts,
  registerAccount,
  loginAccount,
  buildAccountSummary,
  logoutToken,
  getBearerToken,
} = require("../services/authService");

const router = express.Router();

router.get("/captcha", (_req, res) => {
  res.json(issueCaptcha());
});

router.get("/test-accounts", (_req, res) => {
  res.json({ accounts: listTestAccounts() });
});

router.post("/register", (req, res, next) => {
  try {
    const result = registerAccount({
      role: String(req.body.role || "").trim(),
      email: String(req.body.email || "").trim().toLowerCase(),
      username: String(req.body.username || "").trim(),
      password: String(req.body.password || ""),
      captchaId: req.body.captchaId,
      captchaText: req.body.captchaText,
    });

    res.status(201).json(result);
  } catch (error) {
    if (error.message) {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
});

router.post("/login", (req, res, next) => {
  try {
    const result = loginAccount({
      identifier: req.body.identifier,
      password: String(req.body.password || ""),
      captchaId: req.body.captchaId,
      captchaText: req.body.captchaText,
    });

    res.json(result);
  } catch (error) {
    if (error.message) {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
});

router.get("/me", requireAuth, (req, res) => {
  res.json({
    account: buildAccountSummary(req.account),
  });
});

router.post("/logout", requireAuth, (req, res) => {
  logoutToken(getBearerToken(req));
  res.json({ ok: true });
});

module.exports = router;
