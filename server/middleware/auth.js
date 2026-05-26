// Middleware to check if user is logged in
const requireLogin = (req, res, next) => {
  if (!req.session.userId) {
    return res.redirect('/admin/login');
  }
  next();
};

// Middleware for guest check
const requireGuest = (req, res, next) => {
  if (req.session.userId) {
    return res.redirect('/admin/dashboard');
  }
  next();
};

module.exports = {
  requireLogin,
  requireGuest,
};
