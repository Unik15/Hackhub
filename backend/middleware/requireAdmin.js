import { findById } from "../repositories/userRepo.js";
import { hasRole } from "../repositories/userRoleRepo.js";

/**
 * Admin-only gate for the submission review queue. Must run after requireAuth,
 * which populates req.userId. The admin role is read from the user_roles table
 * on every request, so revoking admin access takes effect immediately.
 */
export async function requireAdmin(req, res, next) {
  try {
    const userId = req.userId;
    if (!userId) {
      return res.status(401).json({ error: "Authentication is required" });
    }

    const user = await findById(userId);
    if (!user) {
      return res.status(401).json({ error: "Session is no longer valid" });
    }

    const isAdmin = await hasRole(userId, "admin");
    if (!isAdmin) {
      return res.status(403).json({ error: "Admin access required." });
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
