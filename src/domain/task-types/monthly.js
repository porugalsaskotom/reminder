import { parts, parseUtcOffset } from "../../utils/time.js";

export const monthlyRecurrence = {
  type: "monthly",
  ui: { sectionLabel: "ежемесячные", addLabel: "ежемесячную", creation: "day_then_text" },
  sortTasks(tasks, date, state) {
    const status = task => this.getState(task, state, date, task.recurrence || { day: task.schedule?.day || 1 });
    return [...tasks].sort((a, b) =>
      Number(status(a) === "waiting") - Number(status(b) === "waiting") ||
      Number(a.recurrence?.day || a.schedule?.day || 1) - Number(b.recurrence?.day || b.schedule?.day || 1) ||
      a.id - b.id
    );
  },

  getState(task, state, date, recurrence) {
    const currentDate = dayKey(date, state.reset_at, state.utc_offset);
    const [year, month] = currentDate.split("-").map(Number);
    const requestedDay = Number(recurrence.day) || 1;
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dueDay = Math.min(requestedDay, lastDay);
    const dueDate = year + "-" + String(month).padStart(2, "0") + "-" +
      String(dueDay).padStart(2, "0");

    if (currentDate < dueDate) return "waiting";

    const dueAt = dayStart(dueDate, state.utc_offset, state.reset_at);
    const completedAt = task.last_completed_at
      ? new Date(task.last_completed_at).getTime()
      : 0;

    return completedAt >= dueAt ? "done" : "active";
  }
};
