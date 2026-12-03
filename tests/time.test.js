import test from "node:test";
import assert from "node:assert/strict";
import {
  dayKey,
  dayStart,
  clock,
  isWithinTimeWindow,
  parts
} from "../src/utils/time.js";

test("clock accepts valid 24-hour times and rejects invalid values", () => {
  assert.equal(clock("00:00"), 0);
  assert.equal(clock("23:59"), 1439);
  assert.equal(clock("24:00"), null);
  assert.equal(clock("12:60"), null);
  assert.equal(clock("7:30"), null);
  assert.equal(clock("invalid"), null);
});

test("parts uses the Asia/Tbilisi calendar date and time", () => {
  const value = parts(new Date("2026-12-03T20:30:00.000Z"));
  assert.equal(value.year, "2026");
  assert.equal(value.month, "12");
  assert.equal(value.day, "04");
  assert.equal(value.hour, "00");
  assert.equal(value.minute, "30");
});

test("dayKey changes at reset_at in the Tbilisi timezone", () => {
  assert.equal(
    dayKey(new Date("2026-12-03T01:59:00.000Z"), "06:00"),
    "2026-12-02"
  );
  assert.equal(
    dayKey(new Date("2026-12-03T02:00:00.000Z"), "06:00"),
    "2026-12-03"
  );
});

test("dayKey handles month and year boundaries", () => {
  assert.equal(
    dayKey(new Date("2026-01-01T01:59:00.000Z"), "06:00"),
    "2025-12-31"
  );
  assert.equal(
    dayKey(new Date("2026-01-01T02:00:00.000Z"), "06:00"),
    "2026-01-01"
  );
});

test("dayStart represents midnight in Tbilisi", () => {
  assert.equal(
    dayStart("2026-12-04"),
    new Date("2026-12-03T20:00:00.000Z").getTime()
  );
});

test("time window supports daytime and overnight ranges", () => {
  assert.equal(
    isWithinTimeWindow(new Date("2026-12-03T08:00:00.000Z"), "10:00", "18:00"),
    true
  );
  assert.equal(
    isWithinTimeWindow(new Date("2026-12-03T18:00:00.000Z"), "10:00", "18:00"),
    false
  );
  assert.equal(
    isWithinTimeWindow(new Date("2026-12-03T20:30:00.000Z"), "10:00", "02:00"),
    true
  );
  assert.equal(
    isWithinTimeWindow(new Date("2026-12-03T23:30:00.000Z"), "10:00", "02:00"),
    false
  );
});
