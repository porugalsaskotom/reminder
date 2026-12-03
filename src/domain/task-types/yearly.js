import { parts, parseUtcOffset } from "../../utils/time.js";

export function isValidYearlyDate(month, day) {
  const numericMonth = Number(month);
  const numericDay = Number(day);
  if (!Number.isInteger(numericMonth) || !Number.isInteger(numericDay) ||
      numericMonth < 1 || numericMonth > 12 || numericDay < 1) {
    return false;
  }

  const maxDay = new Date(Date.UTC(2024, numericMonth, 0)).getUTCDate();
  return numericDay <= maxDay;
}

export const yearlyRecurrence = {
  type: "yearly",
  ui: {
    sectionLabel: "ежегодные",
    addLabel: "ежегодную",
    creation: "month_day_then_text"
  },

  sortTasks(tasks) {
    return [...tasks].sort((a, b) =>
      Number(a.recurrence?.month || 1) - Number(b.recurrence?.month || 1) ||
      Number(a.recurrence?.day || 1) - Number(b.recurrence?.day || 1) ||
      a.id - b.id
    );
  },

  getState(task, state, date, recurrence) {
    const currentDate = dayKey(date, state.reset_at, state.utc_offset);
    const [year, currentMonth, currentDay] = currentDate.split("-").map(Number);
    const month = Number(recurrence.month);
    const requestedDay = Number(recurrence.day);
    if (!isValidYearlyDate(month, requestedDay)) return "unsupported";

    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const dueDay = Math.min(requestedDay, lastDay);

    if (currentMonth < month || (currentMonth === month && currentDay < dueDay)) {
      return "waiting";
    }

    const dueDate = year + "-" + String(month).padStart(2, "0") + "-" +
      String(dueDay).padStart(2, "0");
    const dueAt = dayStart(dueDate, state.utc_offset, state.reset_at);
    const completedAt = task.last_completed_at
      ? new Date(task.last_completed_at).getTime()
      : 0;

    return completedAt >= dueAt ? "done" : "active";
  }
};
