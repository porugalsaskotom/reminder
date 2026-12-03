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
    const p = parts(date, state.utc_offset);
    const requestedDay = Number(recurrence.day) || 1;
    const lastDay = new Date(Date.UTC(
      Number(p.year),
      Number(p.month),
      0
    )).getUTCDate();
    const dueDay = Math.min(requestedDay, lastDay);

    if (Number(p.day) < dueDay) return "waiting";

    const offset = parseUtcOffset(state.utc_offset) ?? 240;
    const dueAt = Date.UTC(
      Number(p.year),
      Number(p.month) - 1,
      dueDay
    ) - offset * 60000;
    const completedAt = task.last_completed_at
      ? new Date(task.last_completed_at).getTime()
      : 0;

    return completedAt >= dueAt ? "done" : "active";
  }
};
