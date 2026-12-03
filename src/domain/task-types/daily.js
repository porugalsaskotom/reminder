import { dayKey, dayStart } from "../../utils/time.js";

export const dailyRecurrence = {
  type: "daily",
  ui: { sectionLabel: "ежедневные", addLabel: "ежедневную", creation: "text" },

  getState(task, state, date) {
    const completedAt = task.last_completed_at
      ? new Date(task.last_completed_at).getTime()
      : 0;
    const currentDay = state.current_day || dayKey(date, state.reset_at, state.utc_offset);
    return completedAt >= dayStart(currentDay, state.utc_offset, state.reset_at) ? "done" : "active";
  },

  resetForNewDay(task) {
    return { ...task, last_completed_at: null };
  }
};
