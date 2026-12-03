import { parts } from "../../utils/time.js";

export const monthlyRecurrence = {
  type: "monthly",

  getState(task, state, date, recurrence) {
    const p = parts(date);
    const requestedDay = Number(recurrence.day) || 1;
    const lastDay = new Date(Date.UTC(
      Number(p.year),
      Number(p.month),
      0
    )).getUTCDate();
    const dueDay = Math.min(requestedDay, lastDay);

    if (Number(p.day) < dueDay) return "waiting";

    const dueAt = Date.UTC(
      Number(p.year),
      Number(p.month) - 1,
      dueDay
    ) - 4 * 60 * 60 * 1000;
    const completedAt = task.last_completed_at
      ? new Date(task.last_completed_at).getTime()
      : 0;

    return completedAt >= dueAt ? "done" : "active";
  }
};
