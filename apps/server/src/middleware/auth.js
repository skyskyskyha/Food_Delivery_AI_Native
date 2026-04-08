const { getCurrentAccount } = require("../services/authService");

function requireAuth(req, res, next) {
  const account = getCurrentAccount(req);

  if (!account) {
    return res.status(401).json({ message: "Please log in first" });
  }

  req.account = account;
  next();
}

function requireRole(role) {
  return function roleGuard(req, res, next) {
    if (!req.account) {
      return res.status(401).json({ message: "Please log in first" });
    }

    if (req.account.role !== role) {
      return res.status(403).json({ message: `Only ${role} accounts can access this area` });
    }

    next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
