import { isValidPeriodicRecurrence } from "./recurrence-engine.js";

const TARGET_SCHEMA_VERSION = 5;
const DAILY_ANCHOR = "2000-01-01";

function datePart(year, month, day) {
  return String(year).padStart(4, "0") + "-" +
    String(month).padStart(2, "0") + "-" +
    String(day).padStart(2, "0");
}

function periodic(unit, value, startDate) {
  return {
    type: "periodic",
    start_date: startDate,
    unit,
    value
  };
}

function migrateTask(task) {
  const recurrence = task.recurrence;
  let nextRecurrence;

  if (recurrence?.type === "periodic") {
    nextRecurrence = { ...recurrence };
  } else {
    const type = recurrence?.type || task.period;

    if (type === "daily") {
      nextRecurrence = periodic("day", 1, DAILY_ANCHOR);
    } else if (type === "monthly") {
      const day = Number(recurrence?.day || task.schedule?.day || 1);
      if (!Number.isInteger(day) || day < 1 || day > 31) {
        throw new Error("Cannot migrate monthly task with invalid day: " + task.id);
      }
      nextRecurrence = periodic("month", 1, datePart(2000, 1, day));
    } else if (type === "yearly") {
      const month = Number(recurrence?.month ?? task.schedule?.month);
      const day = Number(recurrence?.day ?? task.schedule?.day);
      const maxDay = month >= 1 && month <= 12
        ? new Date(Date.UTC(2000, month, 0)).getUTCDate()
        : 0;
      if (!Number.isInteger(month) || !Number.isInteger(day) ||
          month < 1 || month > 12 || day < 1 || day > maxDay) {
        throw new Error("Cannot migrate yearly task with invalid date: " + task.id);
      }
      nextRecurrence = periodic("year", 1, datePart(2000, month, day));
    } else {
      throw new Error("Cannot migrate task with unknown recurrence: " + task.id);
    }
  }

  if (!isValidPeriodicRecurrence(nextRecurrence)) {
    throw new Error("Cannot migrate task with invalid periodic recurrence: " + task.id);
  }

  const nextTask = {
    ...task,
    description: task.description ?? "",
    recurrence: nextRecurrence
  };
  delete nextTask.period;
  delete nextTask.schedule;

  return nextTask;
}

export function migrateStateToPeriodic(state) {
  const tasks = (state.tasks || []).map(migrateTask);
  const changed = state.schema_version !== TARGET_SCHEMA_VERSION ||
    tasks.some((task, index) => {
      const original = state.tasks?.[index];
      return original?.recurrence?.type !== "periodic" ||
        Object.hasOwn(original || {}, "period") ||
        Object.hasOwn(original || {}, "schedule") ||
        original?.description == null;
    });

  return {
    changed,
    state: {
      ...state,
      tasks,
      schema_version: TARGET_SCHEMA_VERSION
    }
  };
}

export { TARGET_SCHEMA_VERSION };
