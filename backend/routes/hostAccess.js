import { Router } from "express";
import { body, validationResult } from "express-validator";
import { requireAuth } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/requireAdmin.js";
import { requireRole } from "../middleware/requireRole.js";
import * as hostAccessRepo from "../repositories/hostAccessRequestRepo.js";
import { findById as findUserById } from "../repositories/userRepo.js";
import { findUserWithRoles } from "../repositories/userRepo.js";
import { addUserRole, hasRole as checkUserRole } from "../repositories/userRoleRepo.js";
import { createOrganizerProfile, getOrganizerProfile } from "../repositories/organizerProfileRepo.js";
import { adminClient } from "../config/supabase.js";
import { sendEmail } from "../services/notificationService.js";

const router = Router();
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ORGANIZER_TYPES = new Set([
  "college_university", "student_developer_club", "company",
  "event_organization", "independent_organizer", "other",
]);

// ------------------------------------------------------------
// Student endpoints
// ------------------------------------------------------------

/**
 * POST /api/host/access-request
 * Student submits a request for organizer access.
 */
router.post(
  "/host/access-request",
  requireAuth,
  [
    body("organizationName").trim().notEmpty().withMessage("Organization name is required.").isLength({ max: 200 }),
    body("organizerType").trim().isIn([...ORGANIZER_TYPES]).withMessage("Select a valid organizer type."),
    body("reason").trim().notEmpty().withMessage("Reason is required.").isLength({ max: 1000 }),
    body("website").custom((value) => {
      if (value === undefined || value === null) return true;
      const trimmed = String(value).trim();
      if (trimmed === "") return true;
      // Validate non-empty URLs
      try {
        const url = new URL(trimmed);
        if (url.protocol !== "http:" && url.protocol !== "https:") {
          throw new Error("Enter a valid URL.");
        }
      } catch {
        throw new Error("Enter a valid URL.");
      }
      return true;
    }).withMessage("Enter a valid URL."),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() });
    }

    try {
      const userId = req.userId;
      const user = await findUserById(userId);
      if (!user) return res.status(401).json({ error: "Session is no longer valid" });

      // Verify the user has the student role
      const isStudent = await checkUserRole(userId, "student");
      if (!isStudent) {
        return res.status(403).json({
          code: "STUDENT_ROLE_REQUIRED",
          error: "Only students can request organizer access.",
        });
      }

      // Reject if already an organizer
      const isOrganizer = await checkUserRole(userId, "organizer");
      if (isOrganizer) {
        return res.status(409).json({
          code: "ALREADY_ORGANIZER",
          error: "You already have organizer access.",
        });
      }

      // Check for existing pending/approved request
      const existing = await hostAccessRepo.findPendingByUserId(userId);
      if (existing) {
        return res.status(409).json({
          code: "REQUEST_ALREADY_PENDING",
          error: "You already have a pending access request.",
          request: existing,
        });
      }
      const approved = await hostAccessRepo.findApprovedByUserId(userId);
      if (approved) {
        return res.status(409).json({
          code: "REQUEST_ALREADY_APPROVED",
          error: "You already have an approved request. Complete onboarding to proceed.",
          request: approved,
        });
      }

      const { organizationName, organizerType, reason, website } = req.body;
      const normalizedWebsite = website && String(website).trim() ? String(website).trim() : null;
      const request = await hostAccessRepo.createRequest({
        userId,
        organizationName,
        organizerType,
        reason,
        website: normalizedWebsite,
      });

      // Send admin notification email (best-effort)
      const adminEmail = process.env.OPS_ALERT_EMAIL;
      if (adminEmail) {
        try {
          await sendEmail({
            to: adminEmail,
            subject: "New Host Access Request – HackHub",
            text: [
              "A new host access request has been submitted.",
              "",
              `Student: ${user.name}`,
              `Email: ${user.email}`,
              `Organization: ${organizationName}`,
              `Organizer Type: ${organizerType}`,
              `Reason: ${reason}`,
              `Website: ${website || "N/A"}`,
              `Submitted: ${request.created_at}`,
              "",
              `Review: ${process.env.CLIENT_URL || "http://localhost:5174"}/admin/host-access-requests`,
            ].join("\n"),
          });
        } catch (emailErr) {
          console.error("[host-access] Admin email notification failed:", emailErr.message);
        }
      }

      res.status(201).json({ request, message: "Your request has been submitted." });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/host/access-request/status
 * Student checks their latest request status.
 */
router.get("/host/access-request/status", requireAuth, async (req, res, next) => {
  try {
    const request = await hostAccessRepo.findByUserId(req.userId);
    if (!request) {
      return res.json({ request: null, status: "none" });
    }
    res.json({ request, status: request.status });
  } catch (err) {
    next(err);
  }
});

// ------------------------------------------------------------
// Admin endpoints
// ------------------------------------------------------------

/**
 * GET /api/admin/host-access-requests?status=pending|approved|rejected|all
 */
router.get("/admin/host-access-requests", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const requested = String(req.query.status || "pending").toLowerCase();
    const status = requested === "all" ? null : requested;
    const items = await hostAccessRepo.listRequests({ status });
    res.json({ items, total: items.length });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/admin/host-access-requests/:id
 */
router.get("/admin/host-access-requests/:id", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_PATTERN.test(id)) return res.status(400).json({ error: "Invalid request id." });

    const request = await hostAccessRepo.findById(id);
    if (!request) return res.status(404).json({ error: "Request not found." });

    // Fetch user info
    const user = await findUserById(request.user_id);
    res.json({ request, user: user ? { name: user.name, email: user.email } : null });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/host-access-requests/:id/approve
 */
router.post("/admin/host-access-requests/:id/approve", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_PATTERN.test(id)) return res.status(400).json({ error: "Invalid request id." });

    const note = String(req.body?.note || "").trim();
    const updated = await hostAccessRepo.approveRequest(id, req.userId, note || null);
    if (!updated) {
      return res.status(409).json({ error: "This request was already reviewed or is not pending." });
    }

    // Notify student
    const user = await findUserById(updated.user_id);
    if (user) {
      try {
        await sendEmail({
          to: user.email,
          subject: "Your Host Access Request Has Been Approved – HackHub",
          text: [
            `Hi ${user.name},`,
            "",
            "Your request to become a HackHub organizer has been approved!",
            "",
            "You can now complete your Organizer Profile to start hosting hackathons.",
            "",
            `Complete onboarding: ${process.env.CLIENT_URL || "http://localhost:5174"}/host/onboard`,
            "",
            "— The HackHub Team",
          ].join("\n"),
        });
      } catch (emailErr) {
        console.error("[host-access] Student approval email failed:", emailErr.message);
      }
    }

    res.json({ request: updated, message: "Request approved." });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/admin/host-access-requests/:id/reject
 */
router.post("/admin/host-access-requests/:id/reject", requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_PATTERN.test(id)) return res.status(400).json({ error: "Invalid request id." });

    const note = String(req.body?.note || "").trim();
    if (!note) return res.status(400).json({ error: "A rejection note is required." });

    const updated = await hostAccessRepo.rejectRequest(id, req.userId, note);
    if (!updated) {
      return res.status(409).json({ error: "This request was already reviewed or is not pending." });
    }

    // Notify student
    const user = await findUserById(updated.user_id);
    if (user) {
      try {
        await sendEmail({
          to: user.email,
          subject: "Host Access Request Update – HackHub",
          text: [
            `Hi ${user.name},`,
            "",
            "Unfortunately, your request to become a HackHub organizer was not approved at this time.",
            "",
            `Reason: ${note}`,
            "",
            "You may resubmit your request after addressing the feedback.",
            "",
            "— The HackHub Team",
          ].join("\n"),
        });
      } catch (emailErr) {
        console.error("[host-access] Student rejection email failed:", emailErr.message);
      }
    }

    res.json({ request: updated, message: "Request rejected." });
  } catch (err) {
    next(err);
  }
});

export default router;