// Middleware = a function that runs BEFORE the route. It checks the login token.
const jwt = require("jsonwebtoken");

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";          // "Bearer <token>"
  const token = header.replace("Bearer ", "");

  if (token === "") {
    return res.status(401).json({ message: "Please sign in first." });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);  // { id, role }
    next();                                                // allowed, go to the route
  } catch (err) {
    res.status(401).json({ message: "Session expired. Please sign in again." });
  }
}

function requireAdmin(req, res, next) {
  requireAuth(req, res, function () {
    if (req.user.role !== "admin") {
      return res.status(403).json({ message: "Admins only." });
    }
    next();
  });
}

module.exports = { requireAuth, requireAdmin };
