import { dayKey } from "../utils/time.js";
import {
  periodicTaskState, periodicTaskDueAt, periodicTaskNextDueAt, isValidPeriodicRecurrence,
  nextMonthlyStartDate, nextYearlyStartDate
} from "./recurrence-engine.js";

const periodicStrategy = {
  getState(task, state, date) { return periodicTaskState(task, state, date); },
  sortTasks(tasks) {
    return [...tasks].sort((a, b) =>
      String(a.recurrence.start_date).localeCompare(String(b.recurrence.start_date)) || a.id - b.id
    );
  }
};

const categories = [
  { category: "once", type: "once", ui: { sectionLabel: "ежеразовые", addLabel: "ежеразовую", creation: "once" } },
  { category: "daily", type: "periodic", ui: { sectionLabel: "ежедневные", addLabel: "ежедневную", creation: "fixed", unit: "day", value: 1 } },
  { category: "monthly", type: "periodic", ui: { sectionLabel: "ежемесячные", addLabel: "ежемесячную", creation: "fixed", unit: "month", value: 1 } },
  { category: "yearly", type: "periodic", ui: { sectionLabel: "ежегодные", addLabel: "ежегодную", creation: "fixed", unit: "year", value: 1 } },
  { category: "irregular", type: "periodic", ui: { sectionLabel: "ежекогдашние", addLabel: "ежекогдашнюю", creation: "flexible" } }
];

function isKnownCategory(category) {
  return categories.some(item => item.type === "periodic" && item.category === category);
}

export function taskType(task) {
  if (task?.type === "once") return { type: "once", category: "once" };
  const recurrence = task?.recurrence;
  return recurrence?.type === "periodic" && isKnownCategory(recurrence.category)
    ? recurrence
    : { type: "unsupported", category: "unsupported" };
}

export function getTaskTypes() {
  return categories.map(item => ({
    ...item,
    getState: item.type === "once"
      ? task => task.completed_at ? "done" : "active"
      : periodicStrategy.getState,
    sortTasks: item.type === "once"
      ? tasks => [...tasks].sort((a, b) =>
          String(a.created_at).localeCompare(String(b.created_at)) || a.id - b.id
        )
      : periodicStrategy.sortTasks
  }));
}

export function taskState(task, state, date = new Date()) {
  if (task?.type === "once") {
    if (task.completed_at) return "done";
    const startDate = task.start_date || task.created_at?.slice(0, 10);
    return startDate && startDate > dayKey(date, state.reset_at, state.utc_offset) ? "waiting" : "active";
  }
  const recurrence = taskType(task);
  if (recurrence.type !== "periodic" || !isValidPeriodicRecurrence(recurrence)) return "unsupported";
  return periodicTaskState(task, state, date);
}

export function globalNotificationsPaused(state, date = new Date()) {
  if (!state.enabled) return true;
  const until = typeof state.paused_until === "string" ? Date.parse(state.paused_until) : NaN;
  if (Number.isFinite(until) && date.getTime() < until) return true;
  return state.paused_day === dayKey(date, state.reset_at, state.utc_offset);
}

export function taskNotificationsPaused(task, date = new Date()) {
  const until = task?.notifications_paused_until;
  if (until === "forever") return true;
  const timestamp = typeof until === "string" ? Date.parse(until) : NaN;
  return Number.isFinite(timestamp) && date.getTime() < timestamp;
}

export function pendingTasks(state, date = new Date()) {
  return state.tasks.filter(task =>
    taskState(task, state, date) === "active" && !taskNotificationsPaused(task, date)
  );
}

export function taskNextOccurrenceAt(task, state, date = new Date()) {
  if (task?.type === "once") {
    if (task.completed_at) return null;
    const startDate = task.start_date || task.created_at?.slice(0, 10);
    if (!startDate) return date.getTime();
    const [year, month, day] = startDate.split("-").map(Number);
    const activation = Date.UTC(year, month - 1, day) - (Number((state.utc_offset || "+04:00").slice(1, 3)) * 60 + Number((state.utc_offset || "+04:00").slice(4, 6))) * 60000;
    return (state.utc_offset || "+04:00").startsWith("-") ? Date.UTC(year, month - 1, day) + (Number((state.utc_offset || "-04:00").slice(1, 3)) * 60 + Number((state.utc_offset || "-04:00").slice(4, 6))) * 60000 : activation;
  }
  const status = taskState(task, state, date);
  if (status === "active") return date.getTime();
  if (status === "waiting" || status === "done") {
    return periodicTaskNextDueAt(task, state, date);
  }
  return null;
}

export function taskDueAt(task, state, date = new Date()) {
  if (task?.type === "once") {
    const startDate = task.start_date || task.created_at?.slice(0, 10);
    if (startDate) {
      const [year, month, day] = startDate.split("-").map(Number);
      const offset = state.utc_offset || "+04:00";
      const sign = offset.startsWith("-") ? -1 : 1;
      const minutes = (Number(offset.slice(1, 3)) * 60 + Number(offset.slice(4, 6))) * sign;
      return Date.UTC(year, month - 1, day, 6, 0) - minutes * 60000;
    }
    const createdAt = new Date(task.created_at).getTime();
    return Number.isFinite(createdAt) ? createdAt : null;
  }
  return periodicTaskDueAt(task, state, date);
}

export function taskExpiredAndClearable(task, state, date = new Date()) {
  const endsAt = typeof task?.ends_at === "string" ? Date.parse(task.ends_at) : NaN;
  if (!Number.isFinite(endsAt) || date.getTime() < endsAt) return false;
  if (task?.type === "once") return Number.isFinite(Date.parse(task.completed_at));
  const status = taskState(task, state, date);
  return status === "done" || status === "waiting";
}

export { nextMonthlyStartDate, nextYearlyStartDate };
