import { periodicTaskState, periodicTaskDueAt, isValidPeriodicRecurrence, nextMonthlyStartDate, nextYearlyStartDate } from "./recurrence-engine.js";

const periodicStrategy = {
  getState(task, state, date) { return periodicTaskState(task, state, date); },
  sortTasks(tasks) {
    return [...tasks].sort((a, b) =>
      String(a.recurrence.start_date).localeCompare(String(b.recurrence.start_date)) || a.id - b.id
    );
  }
};

const categories = [
  { category: "daily", ui: { sectionLabel: "ежедневные", addLabel: "ежедневную", creation: "fixed", unit: "day", value: 1 } },
  { category: "monthly", ui: { sectionLabel: "ежемесячные", addLabel: "ежемесячную", creation: "fixed", unit: "month", value: 1 } },
  { category: "yearly", ui: { sectionLabel: "ежегодные", addLabel: "ежегодную", creation: "fixed", unit: "year", value: 1 } },
  { category: "irregular", ui: { sectionLabel: "ежекогдашние", addLabel: "ежекогдашнюю", creation: "flexible" } }
];

export function taskCategory(recurrence) {
  if (categories.some(item => item.category === recurrence?.category)) return recurrence.category;
  if (recurrence?.unit === "day" && recurrence?.value === 1) return "daily";
  if (recurrence?.unit === "month" && recurrence?.value === 1) return "monthly";
  if (recurrence?.unit === "year" && recurrence?.value === 1) return "yearly";
  return "irregular";
}

export function registerRecurrenceType(definition) {
  if (!definition?.category || !definition?.ui) throw new TypeError("A recurrence category needs category and ui metadata");
  categories.push(definition);
}

export function taskRecurrence(task) {
  return task?.recurrence?.type === "periodic"
    ? { ...task.recurrence, category: taskCategory(task.recurrence) }
    : { type: "unsupported", category: "unsupported" };
}

export function recurrenceDefinition(task) {
  return categories.find(item => item.category === taskCategory(task?.recurrence)) || null;
}

export function getRecurrenceTypes() {
  return categories.map(item => ({ ...item, type: "periodic", getState: periodicStrategy.getState, sortTasks: periodicStrategy.sortTasks }));
}

export function taskState(task, state, date = new Date()) {
  const recurrence = taskRecurrence(task);
  if (recurrence.type !== "periodic" || !isValidPeriodicRecurrence(recurrence)) return "unsupported";
  return periodicStrategy.getState(task, state, date);
}

export function pendingTasks(state, date = new Date()) {
  return state.tasks.filter(task => taskState(task, state, date) === "active");
}

export function taskDueAt(task, state, date = new Date()) {
  return periodicTaskDueAt(task, state, date);
}

export function isTaskDone(task, state, date = new Date()) {
  return taskState(task, state, date) === "done";
}

export function groupTasks(state, date) {
  return getRecurrenceTypes().map(definition => {
    const tasks = state.tasks.filter(task => taskCategory(task.recurrence) === definition.category);
    return { type: definition.category, definition, tasks: periodicStrategy.sortTasks(tasks, date, state) };
  });
}

export { nextMonthlyStartDate, nextYearlyStartDate };
