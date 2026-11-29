import test from "node:test";
import assert from "node:assert/strict";
import { getInitials } from "../../frontend/src/utils/initials.js";

test("initials use the first and last word of a full name", () => {
  assert.equal(getInitials("Aarav Rathore", "aarav@iitb.ac.in"), "AR");
  assert.equal(getInitials("  Ada  Lovelace  Byron ", null), "AB");
});

test("initials fall back to two letters for a single-word name", () => {
  assert.equal(getInitials("Aarav", null), "AA");
});

test("initials fall back to the email handle when no name is stored", () => {
  assert.equal(getInitials("", "aarav.rathore@iitb.ac.in"), "AA");
  assert.equal(getInitials(null, "zoe_99@example.com"), "ZO");
});

test("initials never return an empty string", () => {
  assert.equal(getInitials(null, null), "HH");
  assert.equal(getInitials("   ", "!!!"), "HH");
});
