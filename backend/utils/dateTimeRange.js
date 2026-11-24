/**
 * Backend validation for organizer-submitted start/end timestamps.
 *
 * Manual submissions must now carry an exact time, not just a calendar date.
 * A timezone suffix (Z or ±HH:MM) is required so "09:00" can never be silently
 * interpreted differently depending on where the API server runs.
 *
 * Dependency-free so it can be unit-tested without Supabase or Express.
 */

const DATE_TIME_PATTERN =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:?\d{2})$/;

/**
 * Parses an ISO-8601 date+time string into a Date.
 * Returns null for date-only strings, impossible dates, missing timezones,
 * and anything JavaScript would only parse by guessing.
 */
export function parseApiDateTime(value) {
  if (typeof value !== "string") return null;

  const text = value.trim();
  const match = DATE_TIME_PATTERN.exec(text);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  // Reject calendar rollovers such as 2026-02-31 instead of letting Date
  // silently turn them into March.
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return null;
  }

  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Validates the pair together because the important rule ("end must be after
 * start") only exists once both values are known.
 *
 * @returns {{ valid: true, startDate: string, endDate: string }
 *          | { valid: false, field: string, error: string }}
 */
export function validateHackathonDateTimeRange(startValue, endValue) {
  if (!startValue) {
    return {
      valid: false,
      field: "startDate",
      error: "Start date and time are required.",
    };
  }

  if (!endValue) {
    return {
      valid: false,
      field: "endDate",
      error: "End date and time are required.",
    };
  }

  const start = parseApiDateTime(startValue);
  if (!start) {
    return {
      valid: false,
      field: "startDate",
      error: "Enter a valid start date and time, including a timezone.",
    };
  }

  const end = parseApiDateTime(endValue);
  if (!end) {
    return {
      valid: false,
      field: "endDate",
      error: "Enter a valid end date and time, including a timezone.",
    };
  }

  if (end.getTime() <= start.getTime()) {
    return {
      valid: false,
      field: "endDate",
      error: "End date and time must be after the start date and time.",
    };
  }

  // Normalise both offsets to UTC before persistence, so the database always
  // stores the same instant regardless of which offset the client sent.
  return {
    valid: true,
    startDate: start.toISOString(),
    endDate: end.toISOString(),
  };
}
