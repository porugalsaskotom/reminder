import { taskState, taskRecurrence } from "../domain/recurrence.js";
import { isValidPeriodicRecurrence } from "../domain/recurrence-engine.js";

export function createTask(state, { text, description, recurrence }) {
  if (!text?.trim() || typeof description !== "string" ||
      !description.trim() || !isValidPeriodicRecurrence(recurrence)) return null;

  const task = {
    id: state.next_task_id++,
    text: text.trim(),
    description: description.trim(),
    recurrence: { ...recurrence },
    last_completed_at: null
  };
  state.tasks.push(task);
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
  if (current === "active") task.last_completed_at = date.toISOString();
  else if (current === "done") task.last_completed_at = null;
  return task;
}

export function removeTask(state, taskId) {
  const index = state.tasks.findIndex(task => task.id === taskId);
  if (index === -1) return false;
  state.tasks.splice(index, 1);
  return true;
}
