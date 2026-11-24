import {
  calculateDurationMs,
  formatDuration,
  timestampHasTime,
} from "./hackathonDateTime.js";

function safeParseDate(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * "Sep 5" or "Sep 5 – Sep 7". Never throws on null, undefined, or malformed
 * date strings from the API — always returns a display-safe string.
 */
export function formatDateRange(start, end) {
  const startDate = safeParseDate(start);
  if (!startDate) return "Date to be announced";

  const opts = { month: "short", day: "numeric" };
  const startLabel = startDate.toLocaleDateString("en-US", opts);

  const endDate = safeParseDate(end);
  if (!endDate) return startLabel;

  return `${startLabel} – ${endDate.toLocaleDateString("en-US", opts)}`;
}

function dateParts(date, useUtc) {
  return useUtc
    ? [date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()]
    : [date.getFullYear(), date.getMonth(), date.getDate()];
}

function sameDay(a, b, useUtc) {
  const left = dateParts(a, useUtc);
  const right = dateParts(b, useUtc);
  return left[0] === right[0] && left[1] === right[1] && left[2] === right[2];
}

function formatDateLabel(start, end, useUtc) {
  // Date-only rows stay on their stored calendar date: converting midnight UTC
  // to a negative-offset timezone would show the previous day.
  const timeZone = useUtc ? "UTC" : undefined;
  const full = { month: "short", day: "numeric", year: "numeric", timeZone };

  if (!end || sameDay(start, end, useUtc)) {
    return start.toLocaleDateString("en-US", full);
  }

  if (dateParts(start, useUtc)[0] === dateParts(end, useUtc)[0]) {
    const shortStart = start.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone });
    return `${shortStart} – ${end.toLocaleDateString("en-US", full)}`;
  }

  return `${start.toLocaleDateString("en-US", full)} – ${end.toLocaleDateString("en-US", full)}`;
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Everything a card/detail view needs to show one schedule, formatted once so
 * every screen agrees:
 *
 *   { dateLabel: "Nov 15 – 16, 2026",
 *     timeLabel: "8:00 PM – 8:00 AM",
 *     durationLabel: "12 hours" }
 *
 * Date-only historical rows (stored as midnight UTC) return timeLabel: null,
 * so we never invent "12:00 AM" for crawled listings that had no time.
 */
export function formatHackathonSchedule(start, end) {
  const startDate = safeParseDate(start);
  if (!startDate) {
    return { dateLabel: "Date to be announced", timeLabel: null, durationLabel: null };
  }

  const endDate = safeParseDate(end);
  const startHasTime = timestampHasTime(start);
  const endHasTime = endDate ? timestampHasTime(end) : false;

  let timeLabel = null;
  if (startHasTime && endHasTime) {
    timeLabel = `${formatTime(startDate)} – ${formatTime(endDate)}`;
  } else if (startHasTime) {
    timeLabel = `From ${formatTime(startDate)}`;
  } else if (endHasTime) {
    timeLabel = `Until ${formatTime(endDate)}`;
  }

  return {
    dateLabel: formatDateLabel(startDate, endDate, !startHasTime && !endHasTime),
    timeLabel,
    durationLabel: endDate ? formatDuration(calculateDurationMs(startDate, endDate)) : null,
  };
}

/**
 * Single-date formatter for timelines, deadlines, etc. Returns null (not a
 * placeholder string) so callers can decide whether to render the line at all.
 */
export function safeFormatDate(value, opts = { month: "short", day: "numeric", year: "numeric" }) {
  const d = safeParseDate(value);
  return d ? d.toLocaleDateString("en-US", opts) : null;
}

/** Like safeFormatDate, but includes the local time when the row has one. */
export function safeFormatDateTime(value) {
  const d = safeParseDate(value);
  if (!d) return null;

  const opts = { month: "short", day: "numeric", year: "numeric" };
  if (timestampHasTime(value)) {
    opts.hour = "numeric";
    opts.minute = "2-digit";
  } else {
    // Preserve the stored calendar date for legacy date-only rows.
    opts.timeZone = "UTC";
  }

  return d.toLocaleString("en-US", opts);
}

export function isPastDate(value) {
  const d = safeParseDate(value);
  return d ? d.getTime() < Date.now() : false;
}

/**
 * Whole days between now and the given date. Returns null when the date is
 * missing/invalid or already past, so callers can fall back to something
 * other than a negative or NaN count.
 */
export function daysUntil(value) {
  const d = safeParseDate(value);
  if (!d) return null;
  const diff = d.getTime() - Date.now();
  if (diff <= 0) return null;
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}
