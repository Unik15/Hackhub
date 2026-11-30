import { Router } from "express";
import { body, validationResult } from "express-validator";
import jwt from "jsonwebtoken";
import { requireAuth } from "../middleware/auth.js";
import { requireRole } from "../middleware/requireRole.js";
import { requireVerifiedEmail } from "../middleware/requireVerifiedEmail.js";
import {
  createUser,
  findByEmail,
  findUserWithRoles,
} from "../repositories/userRepo.js";
import { addUserRole, hasRole } from "../repositories/userRoleRepo.js";
import * as hostAccessRepo from "../repositories/hostAccessRequestRepo.js";
import {
  createOrganizerProfile,
  getOrganizerProfile,
} from "../repositories/organizerProfileRepo.js";
import {
  OTP_TTL_MS,
  OTP_RESEND_COOLDOWN_SECONDS,
  otpService,
} from "../services/otpService.js";
import { sendOtpEmail } from "../services/notificationService.js";
import { getPasswordStrengthError } from "../utils/passwordPolicy.js";
import { authLimiter, otpRequestLimiter } from "../middleware/rateLimit.js";

const router = Router();
const VALID_ORGANIZER_TYPES = new Set([
  "college_university",
  "student_developer_club",
  "company",
  "event_organization",
  "independent_organizer",
  "other",
]);

function organizerTypeLabel(type) {
  const labels = {
    college_university: "College / University",
    student_developer_club: "Student Developer Club",
    company: "Company",
    event_organization: "Event Organization",
    independent_organizer: "Independent Organizer",
    other: "Other",
  };
  return labels[type] || type;
}

/**
 * GET /api/host/portal
 * Tells the frontend which host flow to show based on the current session.
 * Responses:
 *  - not logged in:  { action: "choose", message: "..." }
 *  - logged in, has organizer role:  { action: "dashboard", user: {...} }
 *  - logged in, no organizer role:  { action: "onboard", user: {...} }
 */
router.get("/portal", async (req, res, next) => {
  try {
    // Read the session token from either the Authorization header or the
    // HTTP-only cookie. We verify the signature with jsonwebtoken in both
    // cases — never trust a manually decoded payload.
    let token = null;
    if (req.headers.authorization?.startsWith("Bearer ")) {
      token = req.headers.authorization.slice(7);
    } else {
      const cookie = req.headers.cookie || "";
      const prefix = "hackhub_session=";
      const entry = cookie
        .split(";")
        .map((v) => v.trim())
        .find((v) => v.startsWith(prefix));
      if (entry) token = entry.slice(prefix.length);
    }

    if (!token) {
      return res.json({ action: "choose" });
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await findUserWithRoles(decoded.sub);
      if (!user) {
        return res.json({ action: "choose" });
      }
      const isOrganizer = user.roles.includes("organizer");
      return res.json({
        action: isOrganizer ? "dashboard" : "onboard",
        user,
      });
    } catch {
      return res.json({ action: "choose" });
    }
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/host/register
 * Creates a new organizer account. Assigns organizer role, creates organizer
 * profile, sends email OTP. Organizer permissions are NOT active until OTP
 * verification succeeds.
 */
router.post(
  "/register",
  authLimiter,
  otpRequestLimiter,
  [
    body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 120 }).withMessage("Name must be at most 120 characters"),
    body("email")
      .isEmail()
      .withMessage("Valid email required")
      .normalizeEmail(),
    body("password").custom((value) => {
      const message = getPasswordStrengthError(value);
      if (message) throw new Error(message);
      return true;
    }),
    body("confirmPassword").custom((value, { req }) => {
      if (value !== req.body.password) throw new Error("Passwords don't match.");
      return true;
    }),
    body("organizationName").custom((value, { req }) => {
      const requiresOrgName = req.body.organizerType !== "independent_organizer";
      if (requiresOrgName && (!value || !value.trim())) {
        throw new Error("Organization name is required.");
      }
      if (value && value.trim().length > 200) {
        throw new Error("Organization name must be 200 characters or fewer.");
      }
      return true;
    }),
    body("designation")
      .optional()
      .trim()
      .isLength({ max: 100 })
      .withMessage("Designation must be 100 characters or fewer."),
    body("organizerType")
      .trim()
      .isIn([...VALID_ORGANIZER_TYPES])
      .withMessage("Select a valid organizer type."),
    body("website")
      .optional()
      .trim()
      .isURL({ require_protocol: true })
      .withMessage("Enter a valid URL including http:// or https://."),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: errors.array()[0].msg,
        errors: errors.array(),
      });
    }

    try {
      const {
        name,
        email,
        password,
        organizationName,
        designation,
        organizerType,
        website,
      } = req.body;

      const existing = await findByEmail(email);
      if (existing?.emailVerified) {
        return res.status(409).json({
          code: "EMAIL_ALREADY_REGISTERED",
          error: "Email already registered. Please sign in instead.",
        });
      }

      if (existing) {
        return res.status(409).json({
          code: "ACCOUNT_PENDING_VERIFICATION",
          error: "This email is already registered but not verified. Request a new verification code.",
          email: existing.email,
          requiresEmailVerification: true,
        });
      }

      // Create the user account (email unverified, role defaults handled in migration)
      const user = await createUser({
        name,
        email,
        password,
        college: "",
      });

      // Assign organizer role through trusted backend logic only
      await addUserRole(user.id, "organizer");

      // Create organizer profile with organization details
      await createOrganizerProfile({
        userId: user.id,
        organizationName: organizationName || "",
        designation: designation || "",
        organizerType,
        contactEmail: email,
        website: website || null,
      });

      // Issue and send OTP
      const otpResult = await otpService.issue(user.id, {
        resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
      });
      if (otpResult.status !== "issued") {
        return res.status(429).json({
          code: "OTP_RESEND_COOLDOWN",
          error: "A verification code was just sent. Please wait before requesting another.",
          retryAfterSeconds: otpResult.retryAfterSeconds,
        });
      }

      try {
        await sendOtpEmail({ to: user.email, name: user.name, otp: otpResult.otp });
      } catch (err) {
        await otpService.revoke(otpResult.otpId).catch(() => {});
        throw err;
      }

      const userWithRoles = await findUserWithRoles(user.id);
      return res.status(201).json({
        user: userWithRoles,
        requiresEmailVerification: true,
        message:
          "Host account created. Verify your email to access the Organizer Dashboard.",
        verification: {
          expiresInSeconds: Math.floor(OTP_TTL_MS / 1000),
          resendAfterSeconds: OTP_RESEND_COOLDOWN_SECONDS,
        },
      });
    } catch (err) {
      if (err.status === 409) {
        return res.status(409).json({ error: err.message, code: err.code });
      }
      next(err);
    }
  }
);

/**
 * POST /api/host/onboard
 * Adds the organizer role to an existing logged-in user (e.g. a student who
 * wants to become a host). Preserves the student role. Creates an organizer
 * profile. Requires verified email.
 */
router.post(
  "/onboard",
  requireAuth,
  requireVerifiedEmail,
  [
    body("organizationName")
      .trim()
      .notEmpty()
      .withMessage("Organization name is required.")
      .isLength({ max: 200 }),
    body("designation")
      .optional()
      .trim()
      .isLength({ max: 100 }),
    body("organizerType")
      .trim()
      .isIn([...VALID_ORGANIZER_TYPES])
      .withMessage("Select a valid organizer type."),
    body("website")
      .optional()
      .trim()
      .isURL({ require_protocol: true })
      .withMessage("Enter a valid URL including http:// or https://."),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        error: errors.array()[0].msg,
        errors: errors.array(),
      });
    }

    try {
      const userId = req.userId;

      // Already an organizer? Return current profile.
      const isOrganizer = await hasRole(userId, "organizer");
      if (isOrganizer) {
        const profile = await getOrganizerProfile(userId);
        const user = await findUserWithRoles(userId);
        return res.json({
          user,
          organizerProfile: profile,
          message: "You already have organizer access.",
        });
      }

      const {
        organizationName,
        designation,
        organizerType,
        website,
      } = req.body;

      const user = await findUserWithRoles(userId);

      // Check for an approved host access request
      const approvedRequest = await hostAccessRepo.findApprovedByUserId(userId);
      if (!approvedRequest) {
        return res.status(403).json({
          code: "NO_APPROVED_REQUEST",
          error: "You need an approved host access request before onboarding.",
        });
      }

      // Assign organizer role through trusted backend logic
      await addUserRole(userId, "organizer");

      // Create organizer profile
      const profile = await createOrganizerProfile({
        userId,
        organizationName,
        designation: designation || "",
        organizerType,
        contactEmail: user?.email,
        website: website || null,
      });

      // Mark request as completed
      await hostAccessRepo.completeRequest(approvedRequest.id);

      // Re-fetch user with updated roles after addUserRole
      const updatedUser = await findUserWithRoles(userId);

      return res.json({
        user: updatedUser,
        organizerProfile: profile,
        message: "Organizer role added. You can now access the Organizer Dashboard.",
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
