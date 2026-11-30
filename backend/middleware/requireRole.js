import { hasRole } from "../repositories/userRoleRepo.js";

/**
 * Role-based access middleware factory. Must run after `requireAuth`
 * (which populates `req.userId`). Reads roles from the database on every
 * request, so role changes take effect immediately — no JWT reissue needed.
 *
 * Usage:
 *   router.get("/organizer/dashboard", requireAuth, requireRole("organizer"), handler);
 *
 * @param {string} requiredRole — 'student', 'organizer', or 'admin'
 * @param {Function} [hasRoleFn] — injected role-check function (defaults to real hasRole)
 */
export function requireRole(requiredRole, hasRoleFn = hasRole) {
  return async function requireRoleMiddleware(req, res, next) {
    try {
      const userId = req.userId;
      if (!userId) {
        return res.status(401).json({ error: "Authentication is required" });
      }

      const allowed = await hasRoleFn(userId, requiredRole);
      if (!allowed) {
        return res.status(403).json({
          error: `${requiredRole} access required.`,
          code: "ROLE_REQUIRED",
        });
      }

      req.requiredRole = requiredRole;
      next();
    } catch (err) {
      next(err);
    }
  };
}
