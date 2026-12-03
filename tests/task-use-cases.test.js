import test from "node:test";
import assert from "node:assert/strict";
import {
  changeMonthlyTaskDay,
  createTask,
  removeTask,
  renameTask,
  toggleTaskCompletion
} from "../src/application/task-use-cases.js";

function makeState(tasks = []) {
  return {
    tasks,
    next_task_id: tasks.reduce((max, task) => Math.max(max, task.id), 0) + 1,
    current_day: "2026-12-04",
    reset_at: "06:00"
  };
}

test("createTask assigns an id and preserves recurrence properties", () => {
  const state = makeState();
  const task = createTask(state, {
    text: "pay rent",
    recurrence: { type: "monthly", day: 5, custom_option: "preserved" }
  });

  assert.equal(task.id, 1);
  assert.equal(task.text, "pay rent");
  assert.deepEqual(task.recurrence, {
    type: "monthly",
    day: 5,
    custom_option: "preserved"
  });
  assert.equal(task.last_completed_at, null);
  assert.equal(state.tasks.length, 1);
  assert.equal(state.next_task_id, 2);
});

test("renameTask changes an existing task and returns null for an unknown id", () => {
  const state = makeState([{ id: 1, text: "old", recurrence: { type: "daily" } }]);
  assert.equal(renameTask(state, 1, "new").text, "new");
  assert.equal(renameTask(state, 99, "missing"), null);
});

test("changeMonthlyTaskDay updates monthly recurrence and removes legacy fields", () => {
  const task = { id: 1, text: "rent", period: "monthly", schedule: { day: 10 } };
  const state = makeState([task]);

  assert.equal(changeMonthlyTaskDay(state, 1, 20), task);
  assert.deepEqual(task.recurrence, { type: "monthly", day: 20 });
  assert.equal("period" in task, false);
  assert.equal("schedule" in task, false);
  assert.equal(changeMonthlyTaskDay(state, 99, 1), null);
  assert.equal(changeMonthlyTaskDay(state, 1, 1), task);
});

test("toggleTaskCompletion completes and then undoes a daily task", () => {
  const task = { id: 1, text: "walk", recurrence: { type: "daily" }, last_completed_at: null };
  const state = makeState([task]);
  const date = new Date("2026-12-04T08:00:00.000Z");

  toggleTaskCompletion(state, 1, date);
  assert.equal(task.last_completed_at, date.toISOString());

  toggleTaskCompletion(state, 1, date);
  assert.equal(task.last_completed_at, null);
  assert.equal(toggleTaskCompletion(state, 99, date), null);
});

test("removeTask deletes an existing task and reports missing ids", () => {
  const state = makeState([
    { id: 1, text: "one", recurrence: { type: "daily" } },
    { id: 2, text: "two", recurrence: { type: "daily" } }
  ]);

  assert.equal(removeTask(state, 1), true);
  assert.deepEqual(state.tasks.map(task => task.id), [2]);
  assert.equal(removeTask(state, 99), false);
});
