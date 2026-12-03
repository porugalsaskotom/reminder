import { dayStart } from "../../utils/time.js";

export const dailyRecurrence = {
  type: "daily",

  getState(task, state, date, recurrence) {
    const completedAt = task.last_completed_at
      ? new Date(task.last_completed_at).getTime()
      : 0;
    const currentDay = state.current_day || stateDay(date, state);
    return completedAt >= dayStart(currentDay) ? "done" : "active";
  },

  resetForNewDay(task) {
    return { ...task, last_completed_at: null };
  }
};

function stateDay(date, state) {
  // Imported lazily through the same time utility to keep the type self-contained.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tbilisi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}
