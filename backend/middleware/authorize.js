/**
 * Role-based authorization middleware factory.
 * Returns 403 if the authenticated user's role is not included in allowed roles.
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: insufficient permissions for this action',
      });
    }
    return next();
  };
}

module.exports = authorize;
