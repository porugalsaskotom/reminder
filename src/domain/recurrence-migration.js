import { isValidPeriodicRecurrence } from "./recurrence-engine.js";

const TARGET_SCHEMA_VERSION = 6;
const CATEGORIES = new Set(["daily", "monthly", "yearly", "irregular"]);

function inferCategory(unit, value) {
  if (unit === "day" && value === 1) return "daily";
  if (unit === "month" && value === 1) return "monthly";
  if (unit === "year" && value === 1) return "yearly";
  return "irregular";
}

function migrateTask(task) {
  const recurrence = task.recurrence;
  if (recurrence?.type !== "periodic") {
    throw new Error("Unsupported legacy recurrence format for task " + task.id +
      ". Restore a schema v6 backup or migrate this record explicitly.");
  }
  if (!isValidPeriodicRecurrence(recurrence)) {
    throw new Error("Cannot migrate task with invalid periodic recurrence: " + task.id);
  }

  const category = CATEGORIES.has(recurrence.category)
    ? recurrence.category
    : inferCategory(recurrence.unit, Number(recurrence.value));
  const nextTask = {
    ...task,
    description: task.description ?? "",
    recurrence: { ...recurrence, category }
  };

  // Remove obsolete fields defensively from periodic records restored from older snapshots.
  delete nextTask.period;
  delete nextTask.schedule;
  return nextTask;
}

export function migrateStateToPeriodic(state) {
  const tasks = (state.tasks || []).map(migrateTask);
  const changed = state.schema_version !== TARGET_SCHEMA_VERSION || tasks.some((task, index) => {
    const original = state.tasks?.[index];
    return original?.recurrence?.category !== task.recurrence.category ||
      Object.hasOwn(original || {}, "period") ||
      Object.hasOwn(original || {}, "schedule") ||
      original?.description == null;
  });
  return { changed, state: { ...state, tasks, schema_version: TARGET_SCHEMA_VERSION } };
}

export { TARGET_SCHEMA_VERSION };
