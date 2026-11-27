import { Router } from "express";
import { body, validationResult } from "express-validator";
import { requireAuth } from "../middleware/auth.js";
import { requireVerifiedEmail } from "../middleware/requireVerifiedEmail.js";
import { requireRole } from "../middleware/requireRole.js";
import { createSubmission } from "../repositories/submissionRepo.js";
import { submissionLimiter } from "../middleware/rateLimit.js";
import * as hackathonRepo from "../repositories/hackathonRepo.js";
import { toggleSavedHackathon } from "../repositories/userRepo.js";
import { filterByProximity, geocodeCity } from "../services/geoService.js";
import { validateHackathonDateTimeRange } from "../utils/dateTimeRange.js";

const router = Router();

// GET /api/hackathons?search=&domain=&mode=&page=&limit=
router.get("/", async (req, res, next) => {
  try {
    const { search, domain, mode, page = 1, limit = 20 } = req.query;
    const result = await hackathonRepo.findMany({ search, domain, mode, page, limit });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// GET /api/hackathons/trending?limit=12&offset=0 — ranked by a lightweight trending score
router.get("/trending", async (req, res, next) => {
  try {
    const { limit = 12, offset = 0 } = req.query;
    const items = await hackathonRepo.findTrending(limit, offset);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

// GET /api/hackathons/nearby?lat=28.6139&lng=77.2090&radius=500
// City search remains supported as a fallback for browsers where location access
// is unavailable: /api/hackathons/nearby?city=Delhi&radius=500
router.get("/nearby", async (req, res, next) => {
  try {
    const city = typeof req.query.city === "string" ? req.query.city.trim() : "";
    const radius = Number(req.query.radius ?? 500);
    const latitude = req.query.lat === undefined ? null : Number(req.query.lat);
    const longitude = req.query.lng === undefined ? null : Number(req.query.lng);
    const hasCoordinates = latitude !== null || longitude !== null;

    if (hasCoordinates && (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180)) {
      return res.status(400).json({ error: "Enter valid latitude and longitude coordinates" });
    }
    if (!hasCoordinates && (!city || city.length > 200)) {
      return res.status(400).json({ error: "Provide valid coordinates or a city" });
    }
    if (!Number.isFinite(radius) || radius < 10 || radius > 2000) {
      return res.status(400).json({ error: "Radius must be between 10 and 2000 km" });
    }

    // Coordinates from the browser are preferred: they are more accurate than a
    // city centroid and they do not require a Google Maps API key.
    const userLocation = hasCoordinates
      ? { lat: latitude, lng: longitude, formattedAddress: "Your current location" }
      : await geocodeCity(city);
    if (!userLocation) {
      return res.status(422).json({ error: "We could not find that location. Try a city and country." });
    }

    const candidates = await hackathonRepo.findLocatedActive();
    // A location search should still be useful when the crawler has no
    // geocoded in-person listings nearby. Keep online events as a fallback;
    // filterByProximity appends them after any physical matches.
    const items = filterByProximity(candidates, userLocation, radius, { includeOnline: true })
      .sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));

    res.json({ items, location: userLocation.formattedAddress || city, radiusKm: radius, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.post(
  "/",
  requireAuth,
  requireVerifiedEmail,
  requireRole("organizer"),
  submissionLimiter,
  [
    body("title").trim().isLength({ min: 1, max: 120 }).withMessage("Title must be between 1 and 120 characters"),
    body("url").trim().isURL({ protocols: ["http", "https"], require_protocol: true }).withMessage("Enter a valid event URL"),
    body("location").trim().isLength({ min: 1, max: 120 }).withMessage("Location is required"),
  ],
  async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) return res.status(400).json({ error: errors.array()[0].msg, errors: errors.array() });

    try {
      const { title, url, location, startDate, endDate } = req.body;

      // Duration is derived from these two instants, so they must carry an
      // exact time and an explicit timezone. Date-only values are rejected:
      // a manual "15 Nov" now means midnight, which is not a real schedule.
      const range = validateHackathonDateTimeRange(startDate, endDate);
      if (!range.valid) {
        return res.status(400).json({
          error: range.error,
          errors: [{ path: range.field, msg: range.error }],
        });
      }

      const geo = /^(online|remote|virtual)\b/i.test(location) ? null : await geocodeCity(location);
      const item = await createSubmission({
        userId: req.user.id,
        organizerEmail: req.user.email,
        title,
        url,
        location,
        startDate: range.startDate,
        endDate: range.endDate,
        latitude: geo?.lat ?? null,
        longitude: geo?.lng ?? null,
      });

      res.status(201).json({ item, message: "Hackathon submitted for review" });
    } catch (err) {
      if (err.status === 409) return res.status(409).json({ error: err.message });
      next(err);
    }
  }
);

router.get("/:id", async (req, res, next) => {
  try {
    const item = await hackathonRepo.findById(req.params.id);
    if (!item) return res.status(404).json({ error: "Hackathon not found" });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

// Save / unsave a hackathon to a user's list (also nudges its trending score)
router.post("/:id/save", requireAuth, async (req, res, next) => {
  try {
    const { saved } = await toggleSavedHackathon(req.userId, req.params.id);
    // trending_score is derived by the trg_trending trigger from views_count,
    // apply_count and recency — saving has no column to feed into it yet.
    res.json({ saved });
  } catch (err) {
    next(err);
  }
});

export default router;
