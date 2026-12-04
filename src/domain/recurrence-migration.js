import { isValidPeriodicRecurrence } from "./recurrence-engine.js";

const TARGET_SCHEMA_VERSION = 6;
const DAILY_ANCHOR = "2000-01-01";

function datePart(year, month, day) {
  return String(year).padStart(4, "0") + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}
function inferCategory(unit, value) {
  if (unit === "day" && value === 1) return "daily";
  if (unit === "month" && value === 1) return "monthly";
  if (unit === "year" && value === 1) return "yearly";
  return "irregular";
}
function periodic(unit, value, startDate, category = inferCategory(unit, value)) {
  return { type: "periodic", category, start_date: startDate, unit, value };
}
function migrateTask(task) {
  const recurrence = task.recurrence;
  let nextRecurrence;
  if (recurrence?.type === "periodic") {
    const value = Number(recurrence.value);
    nextRecurrence = { ...recurrence, category: recurrence.category || inferCategory(recurrence.unit, value) };
  } else {
    const type = recurrence?.type || task.period;
    if (type === "daily") nextRecurrence = periodic("day", 1, DAILY_ANCHOR, "daily");
    else if (type === "monthly") {
      const day = Number(recurrence?.day || task.schedule?.day || 1);
      if (!Number.isInteger(day) || day < 1 || day > 31) throw new Error("Cannot migrate monthly task with invalid day: " + task.id);
      nextRecurrence = periodic("month", 1, datePart(2000, 1, day), "monthly");
    } else if (type === "yearly") {
      const month = Number(recurrence?.month ?? task.schedule?.month);
      const day = Number(recurrence?.day ?? task.schedule?.day);
      const maxDay = month >= 1 && month <= 12 ? new Date(Date.UTC(2000, month, 0)).getUTCDate() : 0;
      if (!Number.isInteger(month) || !Number.isInteger(day) || month < 1 || month > 12 || day < 1 || day > maxDay)
        throw new Error("Cannot migrate yearly task with invalid date: " + task.id);
      nextRecurrence = periodic("year", 1, datePart(2000, month, day), "yearly");
    } else throw new Error("Cannot migrate task with unknown recurrence: " + task.id);
  }
  if (!isValidPeriodicRecurrence(nextRecurrence)) throw new Error("Cannot migrate task with invalid periodic recurrence: " + task.id);
  const nextTask = { ...task, description: task.description ?? "", recurrence: nextRecurrence };
  delete nextTask.period;
  delete nextTask.schedule;
  return nextTask;
}
export function migrateStateToPeriodic(state) {
  const tasks = (state.tasks || []).map(migrateTask);
  const changed = state.schema_version !== TARGET_SCHEMA_VERSION || tasks.some((task, index) => {
    const original = state.tasks?.[index];
    return original?.recurrence?.type !== "periodic" || !original?.recurrence?.category ||
      Object.hasOwn(original || {}, "period") || Object.hasOwn(original || {}, "schedule") || original?.description == null;
  });
  return { changed, state: { ...state, tasks, schema_version: TARGET_SCHEMA_VERSION } };
}
export { TARGET_SCHEMA_VERSION };
