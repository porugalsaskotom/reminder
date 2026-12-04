import { periodicTaskState, isValidPeriodicRecurrence } from "./recurrence-engine.js";

const periodicRecurrence = {
  type: "periodic",
  ui: {
    sectionLabel: "периодические",
    addLabel: "периодическую",
    creation: "periodic"
  },
  getState(task, state, date) {
    return periodicTaskState(task, state, date);
  },
  sortTasks(tasks, date, state) {
    return [...tasks].sort((a, b) =>
      String(a.recurrence.start_date).localeCompare(String(b.recurrence.start_date)) ||
      a.id - b.id
    );
  }
};

const recurrenceTypes = new Map([["periodic", periodicRecurrence]]);

export function registerRecurrenceType(definition) {
  if (!definition?.type || typeof definition.getState !== "function") {
    throw new TypeError("A recurrence type needs a type and getState()");
  }
  recurrenceTypes.set(definition.type, definition);
}

export function taskRecurrence(task) {
  return task?.recurrence?.type === "periodic"
    ? task.recurrence
    : { type: "unsupported" };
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
  if (!definition || !isValidPeriodicRecurrence(recurrence)) return "unsupported";
  return definition.getState(task, state, date, recurrence);
}

export function resetTaskForNewDay(task) {
  return task;
}

export function pendingTasks(state, date = new Date()) {
  return state.tasks.filter(task => taskState(task, state, date) === "active");
}

export function isTaskDone(task, state, date = new Date()) {
  return taskState(task, state, date) === "done";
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
