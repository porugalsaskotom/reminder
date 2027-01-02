import { createTask, completeManualTask, finishManualTask, updateManualTaskDate } from "./task-use-cases.js";
import { dayKey } from "../utils/time.js";
import { COPY } from "../presentation/copy.js";

export function createManualTaskFlow(context) {
  const { tg, deleteMsg, save, screen, showCategory, showTaskDetail, clearPendingFlow, prompt } = context;
  const months = COPY.months;

  function todayKey(s, d) { return dayKey(d, s.reset_at, s.utc_offset); }
  function monthDays(year, month) { return new Date(Date.UTC(year, month, 0)).getUTCDate(); }
  function validYear(year, s, d) {
    const current = Number(todayKey(s, d).slice(0, 4));
    return Number.isInteger(year) && year >= current && year <= current + 11;
  }

  async function showDateChoices(env, s, d, title, values, prefix, columns = 3) {
    const rows = [];
    for (let i = 0; i < values.length; i += columns) {
      rows.push(values.slice(i, i + columns).map(item => ({
        text: String(item.label), callback_data: prefix + item.value
      })));
    }
    const backStage = prefix === "manualday:" ? "month" : prefix === "manualmonth:" ? "year" : "root";
    rows.push([{ text: COPY.buttons.back, callback_data: "manualback:" + backStage }]);
    await screen(env, s, title, { inline_keyboard: rows }, { tg, deleteMsg, save });
    return save(env, s);
  }

  async function chooseYear(env, s, d) {
    const current = Number(todayKey(s, d).slice(0, 4));
    return showDateChoices(env, s, d, COPY.prompts.chooseYear,
      Array.from({ length: 12 }, (_, i) => ({ label: current + i, value: current + i })),
      "manualyear:");
  }

  async function chooseMonth(env, s, d) {
    const today = todayKey(s, d);
    const currentYear = Number(today.slice(0, 4));
    const currentMonth = Number(today.slice(5, 7));
    const values = months.map((label, i) => ({ label, value: i + 1 }))
      .filter(item => s.pending_date_year > currentYear || item.value >= currentMonth);
    return showDateChoices(env, s, d, COPY.prompts.chooseMonth, values, "manualmonth:");
  }

  async function chooseDay(env, s, d) {
    const today = todayKey(s, d);
    const currentYear = Number(today.slice(0, 4));
    const currentMonth = Number(today.slice(5, 7));
    const minimum = s.pending_date_year === currentYear && s.pending_date_month === currentMonth
      ? Number(today.slice(8, 10)) : 1;
    return showDateChoices(env, s, d, COPY.prompts.chooseDay,
      Array.from({ length: monthDays(s.pending_date_year, s.pending_date_month) - minimum + 1 },
        (_, i) => ({ label: minimum + i, value: minimum + i })),
      "manualday:", 7);
  }

  async function startCreate(env, s, d) {
    clearPendingFlow(s);
    s.manual_flow_mode = "create";
    s.current_task_category = "manual";
    s.return_category = "manual";
    s.return_view = "category";
    s.pending_action = "manual_create_text";
    await prompt(env, s, d, COPY.prompts.taskName, "manual_create_text");
  }

  async function startCompletion(env, s, task, d, origin = "all") {
    clearPendingFlow(s);
    s.manual_flow_task_id = task.id;
    s.manual_flow_mode = "complete";
    s.manual_flow_origin = origin;
    s.pending_action = "manual_complete_choice";
    await screen(env, s, COPY.prompts.manualNextDate, { inline_keyboard: [
      [{ text: COPY.buttons.manualSetNextDate, callback_data: "manualnext" }],
      [{ text: COPY.buttons.manualNoRepeat, callback_data: "manualfinish" }],
      [{ text: COPY.buttons.back, callback_data: "manualback" }]
    ] }, { tg, deleteMsg, save });
    return save(env, s);
  }

  async function startEditDate(env, s, task, d) {
    clearPendingFlow(s);
    s.manual_flow_task_id = task.id;
    s.manual_flow_mode = "edit";
    s.pending_action = "manual_edit_date";
    return chooseYear(env, s, d);
  }

  async function selectDay(env, s, d, value) {
    const year = s.pending_date_year;
    const month = s.pending_date_month;
    const origin = s.manual_flow_origin || "all";
    const day = Number(value);
    if (!year || !month || !Number.isInteger(day) || day < 1 || day > monthDays(year, month)) return;
    const selected = year + "-" + String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
    if (selected < todayKey(s, d)) return;
    if (s.pending_action === "manual_create_date") {
      const task = createTask(s, { text: s.pending_task_text, description: "", type: "manual", startDate: selected }, d);
      clearPendingFlow(s);
      if (!task) return showCategory(env, s, d, "manual");
      return showCategory(env, s, d, "manual");
    }
    const task = s.tasks.find(item => item.id === s.manual_flow_task_id && item.type === "manual");
    if (!task) { clearPendingFlow(s); return showCategory(env, s, d, "manual"); }
    let updated = null;
    if (s.pending_action === "manual_complete_date") updated = completeManualTask(s, task.id, selected, d);
    else if (s.pending_action === "manual_edit_date") updated = updateManualTaskDate(s, task.id, selected, d);
    clearPendingFlow(s);
    if (!updated) return showTaskDetail(env, s, task, d, origin);
    return showTaskDetail(env, s, updated, d, origin);
  }

  function handlesCallback(data) {
    return data === "addtype:manual" || data.startsWith("manual");
  }

  async function handleCallback(env, s, data, d) {
    if (data === "addtype:manual") return startCreate(env, s, d);
    if (data === "manualnext") {
      if (s.pending_action !== "manual_complete_choice") return;
      s.pending_action = "manual_complete_date";
      return chooseYear(env, s, d);
    }
    if (data === "manualfinish") {
      if (s.pending_action !== "manual_complete_choice") return;
      const task = s.tasks.find(item => item.id === s.manual_flow_task_id && item.type === "manual");
      const origin = s.manual_flow_origin || "all";
      const updated = task && finishManualTask(s, task.id, d);
      clearPendingFlow(s);
      return updated ? showTaskDetail(env, s, updated, d, origin) : showCategory(env, s, d, "manual");
    }
    if (data.startsWith("manualeditdate:")) {
      const id = Number(data.slice("manualeditdate:".length));
      const task = s.tasks.find(item => item.id === id && item.type === "manual");
      if (!task) return showCategory(env, s, d, "manual");
      return startEditDate(env, s, task, d);
    }
    if (data.startsWith("manualback")) {
      const stage = data.split(":")[1] || "root";
      if (stage === "month" && s.pending_date_year) {
        s.pending_date_month = null;
        return chooseMonth(env, s, d);
      }
      if (stage === "year") {
        s.pending_date_year = null;
        s.pending_date_month = null;
        return chooseYear(env, s, d);
      }
      const mode = s.manual_flow_mode;
      const origin = s.manual_flow_origin || "all";
      const task = s.tasks.find(item => item.id === s.manual_flow_task_id && item.type === "manual");
      if (mode === "complete" && s.pending_action !== "manual_complete_choice") {
        if (!task) { clearPendingFlow(s); return showCategory(env, s, d, "manual"); }
        return startCompletion(env, s, task, d, s.manual_flow_origin || "all");
      }
      if (mode === "create") {
        s.pending_date_year = null;
        s.pending_date_month = null;
        s.pending_action = "manual_create_text";
        return prompt(env, s, d, COPY.prompts.taskName, "manual_create_text");
      }
      clearPendingFlow(s);
      if (mode === "edit" && task) return showTaskDetail(env, s, task, d, "all");
      if (mode === "complete" && task) return showTaskDetail(env, s, task, d, origin);
      return showCategory(env, s, d, "manual");
    }
    if (data.startsWith("manualyear:")) {
      if (!["manual_create_date", "manual_complete_date", "manual_edit_date"].includes(s.pending_action)) return;
      const year = Number(data.slice(11));
      if (!validYear(year, s, d)) return;
      s.pending_date_year = year;
      return chooseMonth(env, s, d);
    }
    if (data.startsWith("manualmonth:")) {
      if (!["manual_create_date", "manual_complete_date", "manual_edit_date"].includes(s.pending_action) || !s.pending_date_year) return;
      const month = Number(data.slice(12));
      if (!Number.isInteger(month) || month < 1 || month > 12) return;
      s.pending_date_month = month;
      return chooseDay(env, s, d);
    }
    if (data.startsWith("manualday:")) {
      if (!["manual_create_date", "manual_complete_date", "manual_edit_date"].includes(s.pending_action)) return;
      return selectDay(env, s, d, data.slice(10));
    }
  }

  function handlesMessage(s) {
    return ["manual_create_text", "manual_create_date", "manual_complete_date", "manual_edit_date"].includes(s.pending_action);
  }

  async function handleMessage(env, s, text, d) {
    if (s.pending_action !== "manual_create_text") return save(env, s);
    if (!text.trim()) return prompt(env, s, d, COPY.validation.taskNameRequired, "manual_create_text");
    if (text.length > 180) return prompt(env, s, d, COPY.validation.nameTooLong, "manual_create_text");
    s.pending_task_text = text;
    s.pending_action = "manual_create_date";
    return chooseYear(env, s, d);
  }

  return { handlesCallback, handleCallback, handlesMessage, handleMessage, startCompletion };
}
