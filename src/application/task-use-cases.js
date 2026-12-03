import { taskState, taskRecurrence } from "../domain/recurrence.js";

export function createTask(state, { text, recurrence }) {
  const task = {
    id: state.next_task_id++,
    text,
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

export function changeMonthlyTaskDay(state, taskId, day) {
  const task = state.tasks.find(item => item.id === taskId);
  if (!task || taskRecurrence(task).type !== "monthly") return null;
  task.recurrence = { type: "monthly", day };
  delete task.period;
  delete task.schedule;
  return task;
}

export function changeYearlyTaskDate(state, taskId, month, day) {
  const task = state.tasks.find(item => item.id === taskId);
  if (!task || taskRecurrence(task).type !== "yearly") return null;
  task.recurrence = { ...taskRecurrence(task), month, day };
  delete task.period;
  delete task.schedule;
  return task;
}

export function toggleTaskCompletion(state, taskId, date) {
  const task = state.tasks.find(item => item.id === taskId);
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
