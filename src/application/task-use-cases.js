import { taskState } from "../domain/recurrence.js";
import { dayStart, dayKey } from "../utils/time.js";
import { isValidPeriodicRecurrence } from "../domain/recurrence-engine.js";

function isValidDateKey(value) {
  if (typeof value !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() + 1 === month && parsed.getUTCDate() === day;
}

export function createTask(state, { text, description = "", recurrence, type = "periodic", startDate }, date = new Date()) {
  if (!text?.trim() || typeof description !== "string" || !["once", "manual", "periodic"].includes(type)) return null;

  let task;
  if (type === "once") {
    const createdAt = date.toISOString();
    const activationDate = /^\d{4}-\d{2}-\d{2}$/.test(startDate || "") ? startDate : createdAt.slice(0, 10);
    const activationAt = new Date(dayStart(activationDate, state.utc_offset, state.reset_at)).toISOString();
    task = {
      id: state.next_task_id++,
      text: text.trim(),
      description: description.trim(),
      type: "once",
      created_at: createdAt,
      start_date: activationDate,
      completed_at: null,
      ends_at: activationAt,
      notifications_paused_until: null
    };
  } else if (type === "manual") {
    if (typeof startDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || startDate < dayKey(date, state.reset_at, state.utc_offset) || !Number.isFinite(dayStart(startDate, state.utc_offset, state.reset_at))) return null;
    const createdAt = date.toISOString();
    task = {
      id: state.next_task_id++, text: text.trim(), description: description.trim(), type: "manual",
      created_at: createdAt, next_due_at: startDate, last_completed_at: null, completed_at: null,
      ends_at: null, notifications_paused_until: null
    };
  } else {
    if (!isValidPeriodicRecurrence(recurrence)) return null;
    task = {
      id: state.next_task_id++,
      text: text.trim(),
      description: description.trim(),
      recurrence: { ...recurrence },
      last_completed_at: null,
      ends_at: null,
      notifications_paused_until: null
    };
  }
  state.tasks.push(task);
  return task;
}

export function pauseTaskNotifications(state, taskId, until) {
  const task = state.tasks.find(item => item.id === taskId);
  if (!task || (until !== "forever" && !Number.isFinite(Date.parse(until)))) return null;
  task.notifications_paused_until = until;
  return task;
}

export function resumeTaskNotifications(state, taskId) {
  const task = state.tasks.find(item => item.id === taskId);
  if (!task) return null;
  task.notifications_paused_until = null;
  return task;
}

export function renameTask(state, taskId, text) {
  const task = state.tasks.find(task => task.id === taskId);
  if (!task) return null;
  task.text = text;
  return task;
}

export function updateTaskDescription(state, taskId, description) {
  const task = state.tasks.find(item => item.id === taskId);
  if (!task) return null;
  task.description = description;
  return task;
}

export function updateTaskEnd(state, taskId, endsAt) {
  const task = state.tasks.find(item => item.id === taskId);
  if (!task || (endsAt !== null && !Number.isFinite(Date.parse(endsAt)))) return null;
  task.ends_at = endsAt;
  return task;
}

export function updateTaskRecurrence(state, taskId, recurrence) {
  const task = state.tasks.find(item => item.id === taskId);
  if (!task || !isValidPeriodicRecurrence(recurrence)) return null;
  task.recurrence = { ...recurrence };
  task.last_completed_at = null;
  return task;
}

export function toggleTaskCompletion(state, taskId, date) {
  const task = state.tasks.find(task => task.id === taskId);
  if (!task) return null;
  const current = taskState(task, state, date);
  if (task.type === "once") {
    task.completed_at = current === "active" ? date.toISOString() : null;
  } else if (task.type === "manual") {
    if (current === "done") { task.completed_at = null; task.ends_at = null; }
    else if (current === "active") {
      task.completed_at = date.toISOString();
      task.ends_at = date.toISOString();
    }
  } else if (current === "active") task.last_completed_at = date.toISOString();
  else if (current === "done") task.last_completed_at = null;
  return task;
}


export function completeManualTask(state, taskId, nextDate, date) {
  const task = state.tasks.find(item => item.id === taskId && item.type === "manual");
  if (!task || task.completed_at || taskState(task, state, date) !== "active" || typeof nextDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || !Number.isFinite(dayStart(nextDate, state.utc_offset, state.reset_at))) return null;
  const today = dayKey(date, state.reset_at, state.utc_offset);
  if (nextDate < today) return null;
  task.last_completed_at = date.toISOString();
  task.next_due_at = nextDate;
  task.completed_at = null;
  task.ends_at = null;
  return task;
}

export function finishManualTask(state, taskId, date) {
  const task = state.tasks.find(item => item.id === taskId && item.type === "manual");
  if (!task || task.completed_at || taskState(task, state, date) !== "active") return null;
  task.last_completed_at = date.toISOString();
  task.completed_at = date.toISOString();
  task.ends_at = date.toISOString();
  return task;
}

export function updateManualTaskDate(state, taskId, nextDate, date) {
  const task = state.tasks.find(item => item.id === taskId && item.type === "manual");
  if (!task || task.completed_at || typeof nextDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(nextDate) || !Number.isFinite(dayStart(nextDate, state.utc_offset, state.reset_at))) return null;
  if (nextDate < dayKey(date, state.reset_at, state.utc_offset)) return null;
  task.next_due_at = nextDate;
  return task;
}

export function removeTask(state, taskId) {
  const index = state.tasks.findIndex(task => task.id === taskId);
  if (index === -1) return false;
  state.tasks.splice(index, 1);
  return true;
}
