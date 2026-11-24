import test from "node:test";
import assert from "node:assert/strict";

import {
  calculateDurationMs,
  combineLocalDateTime,
  formatDuration,
  splitIsoToLocalParts,
} from "../../frontend/src/utils/hackathonDateTime.js";
import { formatHackathonSchedule } from "../../frontend/src/utils/date.js";
import {
  parseApiDateTime,
  validateHackathonDateTimeRange,
} from "../utils/dateTimeRange.js";

function durationOf(start, end) {
  return formatDuration(calculateDurationMs(start, end));
}

test("same-day 8-hour hackathon", () => {
  assert.equal(
    durationOf("2026-11-15T09:00:00+05:30", "2026-11-15T17:00:00+05:30"),
    "8 hours"
  );
});

test("same-day 12-hour hackathon", () => {
  assert.equal(
    durationOf("2026-11-15T08:00:00+05:30", "2026-11-15T20:00:00+05:30"),
    "12 hours"
  );
});

test("overnight hackathon across two calendar days", () => {
  assert.equal(
    durationOf("2026-11-15T20:00:00+05:30", "2026-11-16T08:00:00+05:30"),
    "12 hours"
  );
});

test("exactly 24-hour hackathon", () => {
  assert.equal(
    durationOf("2026-11-15T09:00:00+05:30", "2026-11-16T09:00:00+05:30"),
    "24 hours"
  );
});

test("multi-day 48-hour hackathon", () => {
  assert.equal(
    durationOf("2026-11-15T09:00:00+05:30", "2026-11-17T09:00:00+05:30"),
    "2 days"
  );
});

test("mixed duration shows days and hours", () => {
  assert.equal(
    durationOf("2026-11-15T09:00:00+05:30", "2026-11-16T15:00:00+05:30"),
    "1 day, 6 hours"
  );
});

test("duration keeps minutes when it is not a whole hour", () => {
  assert.equal(
    durationOf("2026-11-15T09:00:00+05:30", "2026-11-15T09:45:00+05:30"),
    "45 minutes"
  );
  assert.equal(
    durationOf("2026-11-15T09:00:00+05:30", "2026-11-15T10:30:00+05:30"),
    "1 hour, 30 minutes"
  );
});

test("end time earlier than start time is rejected", () => {
  const result = validateHackathonDateTimeRange(
    "2026-11-15T17:00:00+05:30",
    "2026-11-15T09:00:00+05:30"
  );
  assert.equal(result.valid, false);
  assert.match(result.error, /after the start/i);
});

test("identical start and end timestamps are rejected", () => {
  const stamp = "2026-11-15T09:00:00+05:30";
  assert.equal(calculateDurationMs(stamp, stamp), null);
  assert.equal(validateHackathonDateTimeRange(stamp, stamp).valid, false);
});

test("missing start time is rejected", () => {
  assert.equal(combineLocalDateTime("2026-11-15", ""), null);
  assert.equal(
    validateHackathonDateTimeRange("2026-11-15", "2026-11-15T17:00:00.000Z").valid,
    false
  );
});

test("missing end time is rejected", () => {
  assert.equal(combineLocalDateTime("2026-11-15", ""), null);
  assert.equal(
    validateHackathonDateTimeRange("2026-11-15T09:00:00.000Z", "2026-11-15").valid,
    false
  );
});

test("timezone offsets resolve to the same UTC instant", () => {
  const parsed = parseApiDateTime("2026-11-15T09:00:00+05:30");
  assert.ok(parsed);
  assert.equal(parsed.toISOString(), "2026-11-15T03:30:00.000Z");
});

test("local date and time survive a UTC round trip", () => {
  const iso = combineLocalDateTime("2026-11-15", "09:00");
  assert.ok(iso);
  assert.deepEqual(splitIsoToLocalParts(iso), {
    date: "2026-11-15",
    time: "09:00",
  });
});

test("historical date-only rows do not get an invented time", () => {
  const schedule = formatHackathonSchedule(
    "2026-11-15T00:00:00.000Z",
    "2026-11-17T00:00:00.000Z"
  );

  assert.equal(schedule.timeLabel, null);
  assert.equal(schedule.durationLabel, "2 days");
  // Rendered in UTC, so the stored calendar date cannot shift by timezone.
  assert.equal(schedule.dateLabel, "Nov 15 – Nov 17, 2026");
});

test("editing round-trips stored date and time values", () => {
  const iso = combineLocalDateTime("2026-11-16", "20:00");
  assert.deepEqual(splitIsoToLocalParts(iso), {
    date: "2026-11-16",
    time: "20:00",
  });
});

test("impossible calendar dates are rejected", () => {
  assert.equal(parseApiDateTime("2026-02-31T09:00:00.000Z"), null);
  assert.equal(combineLocalDateTime("2026-02-31", "09:00"), null);
});

test("timestamps without an explicit timezone are rejected", () => {
  assert.equal(parseApiDateTime("2026-11-15T09:00:00"), null);
});

test("valid range is normalized to UTC for storage", () => {
  const result = validateHackathonDateTimeRange(
    "2026-11-15T09:00:00+05:30",
    "2026-11-15T17:00:00+05:30"
  );

  assert.deepEqual(result, {
    valid: true,
    startDate: "2026-11-15T03:30:00.000Z",
    endDate: "2026-11-15T11:30:00.000Z",
  });
});
