import User from "../models/User.js"; // NEW -- needed by requireAdmin below

/**
 * Usage: router.get("/staff/analytics", requireAuth, requireRole("staff"), handler)
 * Must run AFTER requireAuth (needs req.user to already be set).
 *
 * This is the REAL security boundary for role-based access -- the frontend's
 * ProtectedRoute is just a UX nicety that avoids showing the wrong page
 * briefly. Even if someone bypassed the frontend entirely and called the API
 * directly with Postman, this middleware still blocks them.
 */
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: "You don't have permission to do that." });
    }
    next();
  };
}

/**
 * NEW -- gate for hall management (add/edit/remove). Only a staff account
 * with isAdmin: true may pass. Deliberately checks the DATABASE, not the
 * JWT, because the access token only carries { sub, role } (see
 * utils/tokens.js) -- if it's baked into the JWT instead, promoting or
 * demoting an admin wouldn't take effect until that person's token
 * expires and they log in again. This costs one extra query per
 * hall-write request, which is fine given how infrequently halls change.
 *
 * Must run AFTER requireAuth and requireRole("staff").
 */
export async function requireAdmin(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select("isAdmin");
    if (!user?.isAdmin) {
      return res.status(403).json({ message: "Only an admin staff account can manage halls." });
    }
    next();
  } catch (err) {
    next(err);
  }
}
