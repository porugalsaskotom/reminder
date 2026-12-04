import {
  periodicTaskState, periodicTaskDueAt, isValidPeriodicRecurrence,
  nextMonthlyStartDate, nextYearlyStartDate
} from "./recurrence-engine.js";

const categories = [
  { category: "daily", ui: { sectionLabel: "ежедневные", addLabel: "ежедневную", creation: "fixed", unit: "day", value: 1 } },
  { category: "monthly", ui: { sectionLabel: "ежемесячные", addLabel: "ежемесячную", creation: "fixed", unit: "month", value: 1 } },
  { category: "yearly", ui: { sectionLabel: "ежегодные", addLabel: "ежегодную", creation: "fixed", unit: "year", value: 1 } },
  { category: "irregular", ui: { sectionLabel: "ежекогдашние", addLabel: "ежекогдашнюю", creation: "flexible" } }
];

function isKnownCategory(category) {
  return categories.some(item => item.category === category);
}

export function taskRecurrence(task) {
  const recurrence = task?.recurrence;
  return recurrence?.type === "periodic" && isKnownCategory(recurrence.category)
    ? recurrence
    : { type: "unsupported", category: "unsupported" };
}

export function getRecurrenceTypes() {
  return categories.map(item => ({ ...item, type: "periodic" }));
}

export function taskState(task, state, date = new Date()) {
  const recurrence = taskRecurrence(task);
  if (recurrence.type !== "periodic" || !isValidPeriodicRecurrence(recurrence)) return "unsupported";
  return periodicTaskState(task, state, date);
}

export function pendingTasks(state, date = new Date()) {
  return state.tasks.filter(task => taskState(task, state, date) === "active");
}

export function taskDueAt(task, state, date = new Date()) {
  return periodicTaskDueAt(task, state, date);
}

export { nextMonthlyStartDate, nextYearlyStartDate };
