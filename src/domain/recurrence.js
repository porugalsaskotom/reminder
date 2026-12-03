import { dailyRecurrence } from "./task-types/daily.js";
import { monthlyRecurrence } from "./task-types/monthly.js";
import { yearlyRecurrence } from "./task-types/yearly.js";

const recurrenceTypes = new Map();

export function registerRecurrenceType(definition) {
  if (!definition?.type || typeof definition.getState !== "function") {
    throw new TypeError("A recurrence type needs a type and getState()");
  }
  recurrenceTypes.set(definition.type, definition);
}

registerRecurrenceType(dailyRecurrence);
registerRecurrenceType(monthlyRecurrence);
registerRecurrenceType(yearlyRecurrence);

// Legacy records remain readable while new records use recurrence.
export function taskRecurrence(task) {
  if (task?.recurrence?.type) return task.recurrence;
  if (task?.period === "daily") return { type: "daily" };
  if (task?.period === "monthly") {
    return { type: "monthly", day: task.schedule?.day || 1 };
  }
  return { type: "unsupported" };
}

export function recurrenceDefinition(task) {
  return recurrenceTypes.get(taskRecurrence(task).type) || null;
}

export function getRecurrenceTypes() {
  return [...recurrenceTypes.values()];
}

export function taskState(task, state, date = new Date()) {
  const recurrence = taskRecurrence(task);
  const definition = recurrenceTypes.get(recurrence.type);
  if (!definition) return "unsupported";
  return definition.getState(task, state, date, recurrence);
}

export function resetTaskForNewDay(task) {
  const definition = recurrenceDefinition(task);
  return definition?.resetForNewDay
    ? definition.resetForNewDay(task)
    : task;
}

export function pendingTasks(state, date = new Date()) {
  return state.tasks.filter(task => taskState(task, state, date) === "active");
}

export function isTaskDone(task, state, date = new Date()) {
  return taskState(task, state, date) === "done";
}

export function sortMonthlyTasks(tasks, date, state) {
  return [...tasks].sort((a, b) => {
    const stateA = taskState(a, state, date);
    const stateB = taskState(b, state, date);
    const waitingA = stateA === "waiting" ? 1 : 0;
    const waitingB = stateB === "waiting" ? 1 : 0;
    return waitingA - waitingB ||
      (Number(taskRecurrence(a).day) || 0) -
      (Number(taskRecurrence(b).day) || 0) ||
      a.id - b.id;
  });
}

export function groupTasks(state, date) {
  return getRecurrenceTypes().map(definition => {
    const tasks = state.tasks.filter(task => taskRecurrence(task).type === definition.type);
    const sorted = typeof definition.sortTasks === "function"
      ? definition.sortTasks(tasks, date, state)
      : [...tasks].sort((a, b) => a.id - b.id);
    return { type: definition.type, definition, tasks: sorted };
  });
}
