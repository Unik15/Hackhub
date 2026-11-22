/**
 * Date/time helpers for organizer-submitted hackathons.
 *
 * Dependency-free on purpose: backend tests import this module directly
 * (same pattern as utils/passwordReset.js), so it must not pull in React or
 * any browser-only API.
 *
 * Storage model:
 *  - The form gives us a local calendar date ("YYYY-MM-DD") and a local
 *    wall-clock time ("HH:mm").
 *  - combineLocalDateTime() turns those into an exact UTC ISO timestamp.
 *  - The API/database store that UTC instant in a TIMESTAMPTZ column.
 *  - Displays convert it back to the viewer's local timezone with Intl.
 */

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

function pad(value) {
  return String(value).padStart(2, "0");
}

/**
 * Combines a date input and a time input into one UTC ISO string.
 *
 * Example in India (UTC+05:30):
 *   combineLocalDateTime("2026-11-15", "09:00")
 *   -> "2026-11-15T03:30:00.000Z"
 *
 * Returns null for missing, malformed, or impossible values (e.g. 31 Feb),
 * so callers can show a validation message instead of NaN.
 */
export function combineLocalDateTime(date, time) {
  const dateMatch = DATE_PATTERN.exec(String(date ?? "").trim());
  const timeMatch = TIME_PATTERN.exec(String(time ?? "").trim());
  if (!dateMatch || !timeMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  const hours = Number(timeMatch[1]);
  const minutes = Number(timeMatch[2]);

  // Validate the calendar date before constructing it: Date.UTC(2026, 1, 31)
  // silently rolls over to 3 March, which would be a wrong saved timestamp.
  const calendarCheck = new Date(Date.UTC(year, month - 1, day));
  if (
    calendarCheck.getUTCFullYear() !== year ||
    calendarCheck.getUTCMonth() !== month - 1 ||
    calendarCheck.getUTCDate() !== day
  ) {
    return null;
  }

  const local = new Date(year, month - 1, day, hours, minutes, 0, 0);
  if (Number.isNaN(local.getTime())) return null;

  return local.toISOString();
}

/**
 * Splits a stored ISO timestamp back into the local date/time inputs an edit
 * form would show. Kept here so submitting and editing cannot disagree.
 */
export function splitIsoToLocalParts(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return {
    date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
    time: `${pad(date.getHours())}:${pad(date.getMinutes())}`,
  };
}

/**
 * Exact duration in milliseconds. Returns null when either timestamp is
 * invalid or the range is zero/negative, so the UI never prints NaN or
 * "-2 hours".
 */
export function calculateDurationMs(start, end) {
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return null;
  }

  return endMs - startMs;
}

/**
 * Human-readable duration derived from exact milliseconds.
 *
 * 8h -> "8 hours"; 30h -> "1 day, 6 hours"; 45m -> "45 minutes".
 * Minutes are rounded to the nearest minute so a 90-minute event reads
 * "1 hour, 30 minutes" rather than "1 hour, 29 minutes".
 */
export function formatDuration(durationMs) {
  if (!Number.isFinite(durationMs) || durationMs <= 0) return null;

  const totalMinutes = Math.round(durationMs / 60000);
  if (totalMinutes <= 0) return null;

  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;

  // "1 day" for a 24-hour event reads like a date-only event; "24 hours"
  // matches how organizers describe a standard hackathon.
  if (days === 1 && hours === 0 && minutes === 0) return "24 hours";

  const parts = [];
  if (days > 0) parts.push(`${days} ${days === 1 ? "day" : "days"}`);
  if (hours > 0) parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
  if (minutes > 0) parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);

  return parts.length > 0 ? parts.join(", ") : null;
}

/** Convenience wrapper used by display components. */
export function formatDurationRange(start, end) {
  return formatDuration(calculateDurationMs(start, end));
}

/**
 * Whether a stored timestamp carries a real wall-clock time.
 *
 * Crawled listings that only had a calendar date were written as midnight UTC
 * by parseDateStringToISO(). Those historical rows must keep displaying as
 * dates only — printing "12:00 AM" would invent information the source never
 * had. A genuine midnight UTC event is indistinguishable, but treating it as
 * date-only loses less information than adding a fake time everywhere.
 */
export function timestampHasTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return false;

  return (
    date.getUTCHours() !== 0 ||
    date.getUTCMinutes() !== 0 ||
    date.getUTCSeconds() !== 0 ||
    date.getUTCMilliseconds() !== 0
  );
}

const TIME_24_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Parses the form's machine value ("HH:mm", 24-hour) into the three parts the
 * 12-hour picker displays:
 *
 *   "00:00" -> { hour12: 12, minute: "00", period: "AM" }
 *   "12:00" -> { hour12: 12, minute: "00", period: "PM" }
 *   "17:30" -> { hour12: 5,  minute: "30", period: "PM" }
 */
export function parseTime24(value) {
  const match = TIME_24_PATTERN.exec(String(value ?? "").trim());
  if (!match) return null;

  const hour24 = Number(match[1]);
  return {
    hour12: hour24 % 12 || 12,
    minute: match[2],
    period: hour24 >= 12 ? "PM" : "AM",
  };
}

/**
 * Converts independent 12-hour parts back to the 24-hour "HH:mm" value stored
 * in the form. Returns null for incomplete/invalid selections.
 *
 * 12 AM -> "00:00"; 12 PM -> "12:00"; 1 PM -> "13:00"; 11:59 PM -> "23:59".
 */
export function to24HourTime(hour12, minute, period) {
  const hour = Number(hour12);
  const mins = Number(minute);

  if (!Number.isInteger(hour) || hour < 1 || hour > 12) return null;
  if (!Number.isInteger(mins) || mins < 0 || mins > 59) return null;
  if (period !== "AM" && period !== "PM") return null;

  const normalizedHour = (hour % 12) + (period === "PM" ? 12 : 0);
  return `${pad(normalizedHour)}:${pad(mins)}`;
}

/** Formats "HH:mm" as the padded label shown on the picker trigger. */
export function formatTime12h(value) {
  const parts = parseTime24(value);
  if (!parts) return "";

  return `${pad(parts.hour12)}:${parts.minute} ${parts.period}`;
}
