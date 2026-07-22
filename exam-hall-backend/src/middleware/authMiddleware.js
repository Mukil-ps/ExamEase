import jwt from "jsonwebtoken";

/**
 * Runs before any protected route handler. Reads the accessToken cookie
 * (sent automatically by the browser because of withCredentials on the
 * frontend), verifies its signature and expiry, and attaches the decoded
 * { sub, role } payload to req.user so every controller downstream can
 * trust req.user.id / req.user.role without re-checking anything.
 */
export function requireAuth(req, res, next) {
  const token = req.cookies?.accessToken;

  if (!token) {
    return res.status(401).json({ message: "Not authenticated." });
  }

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    req.user = { id: decoded.sub, role: decoded.role };
    next();
  } catch (err) {
    // Covers both an invalid signature AND an expired token -- either way,
    // the frontend's axios interceptor (see api.js) will catch this 401
    // and redirect to /login.
    return res.status(401).json({ message: "Session expired. Please log in again." });
  }
}
