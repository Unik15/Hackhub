import express, { Router } from "express";
import { body, validationResult } from "express-validator";
import { requireAuth } from "../middleware/auth.js";
import { findById, updateProfile } from "../repositories/userRepo.js";
import { listParticipatingForEmail, listSavedForUser } from "../repositories/hackathonRepo.js";
import { geocodeCity } from "../services/geoService.js";
import { adminClient } from "../config/supabase.js";

const router = Router();

// Bio text is free-form but bounded: the same columns feed the profile page, so
// an unbounded value would be rendered straight into the UI.
const MAX_HEADLINE = 160;
const MAX_ABOUT = 2000;
const MAX_LINK = 300;

// Avatar upload limits.
const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

function parseDataUrl(dataUrl) {
  if (typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:(image\/(jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  return { mimeType: match[1], base64: match[3] };
}

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const user = await findById(req.userId);
    if (!user) return res.status(404).json({ error: "User not found" });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// Events this account registered for. Matched on the session email because
// `participants` rows are created before/without an account id.
router.get("/hackathons", requireAuth, async (req, res, next) => {
  try {
    const user = await findById(req.userId);
    if (!user) return res.status(401).json({ error: "Session is no longer valid" });
    const items = await listParticipatingForEmail(user.email);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get("/saved", requireAuth, async (req, res, next) => {
  try {
    const items = await listSavedForUser(req.userId);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.put(
  "/",
  requireAuth,
  [
    body("name").optional().trim().isLength({ min: 2, max: 80 }),
    body("profile.headline")
      .optional({ nullable: true })
      .isString()
      .trim()
      .isLength({ max: MAX_HEADLINE }),
    body("profile.about")
      .optional({ nullable: true })
      .isString()
      .trim()
      .isLength({ max: MAX_ABOUT }),
    body("profile.links.github")
      .optional({ nullable: true })
      .isString()
      .trim()
      .isLength({ max: MAX_LINK }),
    body("profile.links.linkedin")
      .optional({ nullable: true })
      .isString()
      .trim()
      .isLength({ max: MAX_LINK }),
    body("profile.links.portfolio")
      .optional({ nullable: true })
      .isString()
      .trim()
      .isLength({ max: MAX_LINK }),
    body("profile.skills").optional().isArray(),
    body("profile.interests").optional().isArray(),
    body("profile.experience").optional().isIn(["beginner", "intermediate", "advanced"]),
    body("profile.city").optional().isString(),
    body("profile.preferredMode").optional().isIn(["online", "offline", "both"]),
    body("phone").optional().isString(),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
      const { name, profile = {}, phone, notificationPrefs } = req.body;

      // Re-geocode if the city changed, so location-based filtering stays accurate
      if (profile.city) {
        const geo = await geocodeCity(profile.city);
        if (geo) {
          profile.location = { coordinates: [geo.lng, geo.lat] };
        }
      }

      const user = await updateProfile(req.userId, { name, profile, phone, notificationPrefs });
      res.json({ user });
    } catch (err) {
      next(err);
    }
  }
);

// Upload a profile avatar. Accepts a base64 data URL in `avatar` field.
// Stored in the public `avatars` Supabase Storage bucket; URL saved to users.avatar_url.
router.post(
  "/avatar",
  express.json({ limit: "3mb" }),
  requireAuth,
  [
    body("avatar")
      .notEmpty()
      .custom((value) => {
        const parsed = parseDataUrl(value);
        if (!parsed) throw new Error("Invalid image format");
        const bytes = Buffer.byteLength(parsed.base64, "base64");
        if (bytes > MAX_AVATAR_BYTES) throw new Error("Image must be 2 MB or smaller");
        if (!AVATAR_MIME_TYPES.includes(parsed.mimeType)) {
          throw new Error("Only JPEG, PNG, WebP or GIF images are allowed");
        }
        return true;
      }),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });

    try {
      const { mimeType, base64 } = parseDataUrl(req.body.avatar);
      const buffer = Buffer.from(base64, "base64");
      const fileName = `${req.userId}/${Date.now()}.${mimeType.split("/")[1]}`;

      const { error: uploadError } = await adminClient.storage
        .from("avatars")
        .upload(fileName, buffer, { contentType: mimeType, upsert: true });

      if (uploadError) throw uploadError;

      const { data: publicUrl } = adminClient.storage.from("avatars").getPublicUrl(fileName);

      const user = await updateProfile(req.userId, {
        profile: { avatarUrl: publicUrl.publicUrl },
      });
      res.json({ user });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
