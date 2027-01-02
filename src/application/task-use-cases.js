import { taskState } from "../domain/recurrence.js";
import { dayStart } from "../utils/time.js";
import { isValidPeriodicRecurrence } from "../domain/recurrence-engine.js";

export function createTask(state, { text, description = "", recurrence, type = "periodic", startDate }, date = new Date()) {
  if (!text?.trim() || typeof description !== "string" || !["once", "periodic"].includes(type)) return null;

  let task;
  if (type === "once") {
    const createdAt = date.toISOString();
    const activationDate = /^\\d{4}-\\d{2}-\\d{2}$/.test(startDate || "") ? startDate : createdAt.slice(0, 10);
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
  } else if (current === "active") task.last_completed_at = date.toISOString();
  else if (current === "done") task.last_completed_at = null;
  return task;
}

export function removeTask(state, taskId) {
  const index = state.tasks.findIndex(task => task.id === taskId);
  if (index === -1) return false;
  state.tasks.splice(index, 1);
  return true;
}
