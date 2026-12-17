import { clock, localDateTimeToUtc, dayKey } from "../utils/time.js";
import { updateTaskEnd } from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";

export function createTaskEndFlow(context) {
  const { tg, deleteMsg, save, screen, clearPendingFlow, showTaskDetail } = context;
  const months = COPY.months;

  function cancelKeyboard(taskId, origin) {
    return [[{
      text: COPY.buttons.back,
      callback_data: "taskendcancel:" + taskId + ":" + origin
    }]];
  }

  async function showYears(env, s, d, task, origin) {
    const year = Number(dayKey(d, s.reset_at, s.utc_offset).slice(0, 4));
    const rows = [];
    const values = Array.from({ length: 12 }, (_, i) => year + i);
    for (let i = 0; i < values.length; i += 3) {
      rows.push(values.slice(i, i + 3).map(value => ({
        text: String(value), callback_data: "endyear:" + task.id + ":" + origin + ":" + value
      })));
    }
    rows.push([{ text: COPY.prompts.endNone,
      callback_data: "taskendnone:" + task.id + ":" + origin }]);
    rows.push(...cancelKeyboard(task.id, origin));
    s.pending_action = "task_end_date";
    s.editing_task_id = task.id;
    await screen(env, s, COPY.prompts.chooseEndDate, { inline_keyboard: rows }, { tg, deleteMsg, save });
    return save(env, s);
  }

  async function showMonths(env, s, d, task, origin) {
    const current = dayKey(d, s.reset_at, s.utc_offset);
    const currentYear = Number(current.slice(0, 4));
    const currentMonth = Number(current.slice(5, 7));
    const firstMonth = s.pending_date_year === currentYear ? currentMonth : 1;
    const values = months.map((label, index) => ({ label, value: index + 1 }))
      .filter(item => item.value >= firstMonth);
    const rows = [];
    for (let i = 0; i < values.length; i += 3) {
      rows.push(values.slice(i, i + 3).map(item => ({
        text: item.label,
        callback_data: "endmonth:" + task.id + ":" + origin + ":" + item.value
      })));
    }
    rows.push(...cancelKeyboard(task.id, origin));
    await screen(env, s, COPY.prompts.chooseMonth, { inline_keyboard: rows }, { tg, deleteMsg, save });
    return save(env, s);
  }

  async function showDays(env, s, d, task, origin) {
    const count = new Date(Date.UTC(s.pending_date_year, s.pending_date_month, 0)).getUTCDate();
    const today = dayKey(d, s.reset_at, s.utc_offset);
    const currentYear = Number(today.slice(0, 4));
    const currentMonth = Number(today.slice(5, 7));
    const firstDay = s.pending_date_year === currentYear && s.pending_date_month === currentMonth
      ? Number(today.slice(8, 10)) : 1;
    const rows = [];
    const days = Array.from({ length: count - firstDay + 1 }, (_, index) => firstDay + index);
    for (let i = 0; i < days.length; i += 7) {
      rows.push(days.slice(i, i + 7).map(day => ({
        text: String(day),
        callback_data: "endday:" + task.id + ":" + origin + ":" + day
      })));
    }
    rows.push(...cancelKeyboard(task.id, origin));
    await screen(env, s, COPY.prompts.chooseDay, { inline_keyboard: rows }, { tg, deleteMsg, save });
    return save(env, s);
  }

  function handlesCallback(data) {
    return ["taskend:", "taskendcancel:", "taskendnone:", "endyear:", "endmonth:", "endday:"]
      .some(prefix => data.startsWith(prefix));
  }

  async function handleCallback(env, s, data, d) {
    const parts = data.split(":");
    const id = Number(parts[1]);
    const origin = parts[2] === "home" ? "home" : "all";
    const task = s.tasks.find(item => item.id === id);
    if (!task) {
      clearPendingFlow(s);
      return;
    }

    if (data.startsWith("taskendcancel:")) {
      clearPendingFlow(s);
      return showTaskDetail(env, s, task, d, origin);
    }

    if (data.startsWith("taskendnone:")) {
      updateTaskEnd(s, id, null);
      clearPendingFlow(s);
      return showTaskDetail(env, s, task, d, origin);
    }

    if (data.startsWith("taskend:")) {
      clearPendingFlow(s);
      s.editing_task_id = id;
      s.return_view = origin;
      return showYears(env, s, d, task, origin);
    }

    if (data.startsWith("endyear:")) {
      const year = Number(parts[3]);
      const currentYear = Number(dayKey(d, s.reset_at, s.utc_offset).slice(0, 4));
      if (!Number.isInteger(year) || year < currentYear || year > currentYear + 11 ||
          s.pending_action !== "task_end_date" || s.editing_task_id !== id) return;
      s.pending_date_year = year;
      s.pending_date_month = null;
      return showMonths(env, s, d, task, origin);
    }

    if (data.startsWith("endmonth:")) {
      const month = Number(parts[3]);
      const selectedYear = s.pending_date_year;
      const currentYear = Number(dayKey(d, s.reset_at, s.utc_offset).slice(0, 4));
      if (!Number.isInteger(selectedYear) || selectedYear < currentYear || selectedYear > currentYear + 11 ||
          !Number.isInteger(month) || month < 1 || month > 12 ||
          s.pending_action !== "task_end_date" || s.editing_task_id !== id) return;
      s.pending_date_month = month;
      return showDays(env, s, d, task, origin);
    }

    if (data.startsWith("endday:")) {
      if (!Number.isInteger(s.pending_date_year) || !Number.isInteger(s.pending_date_month) ||
          s.pending_date_month < 1 || s.pending_date_month > 12 ||
          s.pending_action !== "task_end_date" || s.editing_task_id !== id) return;
      const day = Number(parts[3]);
      const date = s.pending_date_year + "-" + String(s.pending_date_month).padStart(2, "0") +
        "-" + String(day).padStart(2, "0");
      const validDay = new Date(Date.UTC(s.pending_date_year, s.pending_date_month, 0)).getUTCDate();
      if (!Number.isInteger(day) || day < 1 || day > validDay) return;
      s.pending_end_date = date;
      s.pending_action = "task_end_time";
      await screen(env, s, COPY.prompts.taskEndTime, { inline_keyboard: cancelKeyboard(id, origin) },
        { tg, deleteMsg, save });
      return save(env, s);
    }
  }

  function handlesMessage(s) {
    return s.pending_action === "task_end_time";
  }

  async function handleMessage(env, s, text, d) {
    const minutes = clock(text);
    if (minutes === null) {
      await screen(env, s, COPY.validation.invalidEndTime, { inline_keyboard:
        cancelKeyboard(s.editing_task_id, s.return_view === "home" ? "home" : "all") },
      { tg, deleteMsg, save });
      return save(env, s);
    }
    const endsAt = localDateTimeToUtc(s.pending_end_date, text, s.utc_offset);
    if (!endsAt || Date.parse(endsAt) <= d.getTime()) {
      await screen(env, s, COPY.validation.invalidEndDate, { inline_keyboard:
        cancelKeyboard(s.editing_task_id, s.return_view === "home" ? "home" : "all") },
      { tg, deleteMsg, save });
      return save(env, s);
    }
    const taskId = s.editing_task_id;
    const task = s.tasks.find(item => item.id === taskId);
    if (!task) {
      clearPendingFlow(s);
      return;
    }
    updateTaskEnd(s, taskId, endsAt);
    const origin = s.return_view === "home" ? "home" : "all";
    clearPendingFlow(s);
    return showTaskDetail(env, s, task, d, origin);
  }

  return { handlesCallback, handleCallback, handlesMessage, handleMessage };
}
