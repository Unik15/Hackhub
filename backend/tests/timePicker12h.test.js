import test from "node:test";
import assert from "node:assert/strict";

import {
  calculateDurationMs,
  combineLocalDateTime,
  formatDuration,
  formatTime12h,
  parseTime24,
  splitIsoToLocalParts,
  to24HourTime,
} from "../../frontend/src/utils/hackathonDateTime.js";

test("12-hour selections convert to the documented 24-hour values", () => {
  const cases = [
    [12, "00", "AM", "00:00", "12:00 AM"],
    [1, "00", "AM", "01:00", "01:00 AM"],
    [9, "00", "AM", "09:00", "09:00 AM"],
    [12, "00", "PM", "12:00", "12:00 PM"],
    [1, "00", "PM", "13:00", "01:00 PM"],
    [5, "00", "PM", "17:00", "05:00 PM"],
    [5, "30", "PM", "17:30", "05:30 PM"],
    [11, "59", "PM", "23:59", "11:59 PM"],
  ];

  for (const [hour, minute, period, expected24, expectedLabel] of cases) {
    assert.equal(to24HourTime(hour, minute, period), expected24);
    assert.equal(formatTime12h(expected24), expectedLabel);
  }
});

test("existing 24-hour values load into the correct 12-hour parts", () => {
  assert.deepEqual(parseTime24("17:30"), {
    hour12: 5,
    minute: "30",
    period: "PM",
  });
  assert.deepEqual(parseTime24("00:00"), {
    hour12: 12,
    minute: "00",
    period: "AM",
  });
  assert.deepEqual(parseTime24("12:00"), {
    hour12: 12,
    minute: "00",
    period: "PM",
  });
});

test("missing or invalid hour, minute, or period is rejected", () => {
  assert.equal(to24HourTime(null, "00", "AM"), null);
  assert.equal(to24HourTime(0, "00", "AM"), null);
  assert.equal(to24HourTime(13, "00", "PM"), null);
  assert.equal(to24HourTime(5, "60", "PM"), null);
  assert.equal(to24HourTime(5, "30", "XM"), null);
  assert.equal(parseTime24(""), null);
  assert.equal(formatTime12h(""), "");
});

test("midnight and noon keep the correct calendar time", () => {
  const midnight = combineLocalDateTime("2026-11-15", to24HourTime(12, "00", "AM"));
  const noon = combineLocalDateTime("2026-11-15", to24HourTime(12, "00", "PM"));

  assert.deepEqual(splitIsoToLocalParts(midnight), {
    date: "2026-11-15",
    time: "00:00",
  });
  assert.deepEqual(splitIsoToLocalParts(noon), {
    date: "2026-11-15",
    time: "12:00",
  });
});

test("AM to PM changes the underlying timestamp by 12 hours", () => {
  const morning = combineLocalDateTime("2026-11-15", to24HourTime(5, "00", "AM"));
  const evening = combineLocalDateTime("2026-11-15", to24HourTime(5, "00", "PM"));

  assert.equal(
    new Date(evening).getTime() - new Date(morning).getTime(),
    12 * 60 * 60 * 1000
  );
});

test("same-day 12-hour selection calculates an 8-hour duration", () => {
  const start = combineLocalDateTime("2026-11-15", to24HourTime(9, "00", "AM"));
  const end = combineLocalDateTime("2026-11-15", to24HourTime(5, "00", "PM"));

  assert.equal(formatDuration(calculateDurationMs(start, end)), "8 hours");
});

test("overnight selection calculates a 12-hour duration", () => {
  const start = combineLocalDateTime("2026-11-15", to24HourTime(8, "00", "PM"));
  const end = combineLocalDateTime("2026-11-16", to24HourTime(8, "00", "AM"));

  assert.equal(formatDuration(calculateDurationMs(start, end)), "12 hours");
});

test("multi-day selection calculates a 24-hour duration", () => {
  const start = combineLocalDateTime("2026-11-15", to24HourTime(9, "00", "AM"));
  const end = combineLocalDateTime("2026-11-16", to24HourTime(9, "00", "AM"));

  assert.equal(formatDuration(calculateDurationMs(start, end)), "24 hours");
});

test("changing the date keeps the selected time", () => {
  const first = splitIsoToLocalParts(
    combineLocalDateTime("2026-11-15", to24HourTime(5, "30", "PM"))
  );
  const second = splitIsoToLocalParts(
    combineLocalDateTime("2026-11-20", to24HourTime(5, "30", "PM"))
  );

  assert.equal(first.time, "17:30");
  assert.equal(second.time, "17:30");
  assert.notEqual(first.date, second.date);
});

test("editing loads the stored time as a 12-hour representation", () => {
  assert.equal(formatTime12h("17:30"), "05:30 PM");
  assert.equal(formatTime12h("00:15"), "12:15 AM");
  assert.equal(formatTime12h("12:45"), "12:45 PM");
});
