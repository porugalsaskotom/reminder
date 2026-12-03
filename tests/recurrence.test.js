import test from "node:test";
import assert from "node:assert/strict";
import {
  getRecurrenceTypes,
  isTaskDone,
  pendingTasks,
  taskRecurrence,
  taskState
} from "../src/domain/recurrence.js";

const state = { current_day: "2026-12-04", reset_at: "06:00", tasks: [] };
const at = value => new Date(value);

test("daily and monthly recurrence types are registered", () => {
  const types = getRecurrenceTypes().map(item => item.type);
  assert.deepEqual(types, ["daily", "monthly"]);
});

test("legacy daily and monthly records are normalized", () => {
  assert.deepEqual(taskRecurrence({ period: "daily" }), { type: "daily" });
  assert.deepEqual(
    taskRecurrence({ period: "monthly", schedule: { day: 17 } }),
    { type: "monthly", day: 17 }
  );
  assert.deepEqual(taskRecurrence({}), { type: "unsupported" });
});

test("daily task becomes done only when completed on the current task day", () => {
  const task = {
    id: 1,
    period: "daily",
    last_completed_at: "2026-12-03T22:00:00.000Z"
  };
  assert.equal(taskState(task, state, at("2026-12-04T08:00:00.000Z")), "done");
  assert.equal(
    taskState(task, { ...state, current_day: "2026-12-05" }, at("2026-12-05T08:00:00.000Z")),
    "active"
  );
});

test("daily completion uses reset_at when current_day is absent", () => {
  const task = {
    recurrence: { type: "daily" },
    last_completed_at: "2026-12-03T01:30:00.000Z"
  };
  const noCurrentDay = { reset_at: "06:00", tasks: [] };
  assert.equal(
    taskState(task, noCurrentDay, at("2026-12-03T02:30:00.000Z")),
    "done"
  );
});

test("monthly task waits until its due day", () => {
  const task = { recurrence: { type: "monthly", day: 15 }, last_completed_at: null };
  assert.equal(taskState(task, state, at("2026-12-14T12:00:00.000Z")), "waiting");
  assert.equal(taskState(task, state, at("2026-12-15T12:00:00.000Z")), "active");
});

test("monthly completion is measured from midnight in Tbilisi on the due day", () => {
  const task = {
    recurrence: { type: "monthly", day: 15 },
    last_completed_at: "2026-12-14T20:00:00.000Z"
  };
  assert.equal(taskState(task, state, at("2026-12-15T08:00:00.000Z")), "done");
  assert.equal(isTaskDone(task, state, at("2026-12-15T08:00:00.000Z")), true);
});

test("monthly due day is clamped to the last day of short months", () => {
  const task = { recurrence: { type: "monthly", day: 31 }, last_completed_at: null };
  assert.equal(taskState(task, state, at("2026-02-27T12:00:00.000Z")), "waiting");
  assert.equal(taskState(task, state, at("2026-02-28T12:00:00.000Z")), "active");
  assert.equal(taskState(task, state, at("2024-02-28T12:00:00.000Z")), "waiting");
  assert.equal(taskState(task, state, at("2024-02-29T12:00:00.000Z")), "active");
});

test("monthly due day is clamped in 30-day months", () => {
  const task = { recurrence: { type: "monthly", day: 31 }, last_completed_at: null };
  assert.equal(taskState(task, state, at("2026-04-29T12:00:00.000Z")), "waiting");
  assert.equal(taskState(task, state, at("2026-04-30T12:00:00.000Z")), "active");
});

test("unsupported recurrence types do not become pending tasks", () => {
  const task = { id: 9, recurrence: { type: "future-type" } };
  const current = { ...state, tasks: [task] };
  assert.equal(taskState(task, current), "unsupported");
  assert.deepEqual(pendingTasks(current), []);
});
