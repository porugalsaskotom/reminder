import { getTaskTypes, nextMonthlyStartDate, nextYearlyStartDate } from "../domain/recurrence.js";
import { dayKey as key } from "../utils/time.js";
import { createTask } from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";

export function createTaskCreationFlow(context) {
  const { tg, deleteMsg, save, screen, showCategory, clearPendingFlow, prompt } = context;
  const MONTHS = COPY.months;

  async function dateChoices(env, s, d, title, values, prefix, columns = 3) {
    const rows = [];
    for (let i = 0; i < values.length; i += columns) {
      rows.push(values.slice(i, i + columns).map(item => ({
        text: String(item.label),
        callback_data: prefix + item.value
      })));
    }
    rows.push([{
      text: COPY.buttons.back,
      callback_data: "category:" + (s.pending_recurrence?.category || s.current_task_category || "daily")
    }]);
    s.pending_action = prefix.startsWith("rmonth")
      ? "recurrence_month_day"
      : prefix.startsWith("ryear") ? "recurrence_year_date" : "recurrence_start_date";
    await screen(env, s, title, { inline_keyboard: rows }, { tg, deleteMsg, save });
    return save(env, s);
  }

  function monthDays(year, month) {
    return new Date(Date.UTC(year, month, 0)).getUTCDate();
  }

  async function chooseDateUnit(env, s, d, kind) {
    const effective = key(d, s.reset_at, s.utc_offset);
    const [year] = effective.split("-").map(Number);
    if (kind === "monthly") {
      return dateChoices(env, s, d, COPY.prompts.chooseMonthDay,
        Array.from({ length: 31 }, (_, i) => ({ label: i + 1, value: i + 1 })),
        "rmonthday:", 7);
    }
    if (kind === "yearly") {
      return dateChoices(env, s, d, COPY.prompts.chooseMonth,
        MONTHS.map((label, i) => ({ label, value: i + 1 })), "ryearmonth:", 3);
    }
    return dateChoices(env, s, d, COPY.prompts.chooseYear,
      Array.from({ length: 12 }, (_, i) => ({ label: year + i, value: year + i })),
      "rdateyear:", 3);
  }

  async function finishNewTask(env, s, d) {
    const category = s.return_category || s.current_task_category ||
      (s.pending_task_type === "once" ? "once" : s.pending_recurrence?.category);
    const task = createTask(s, {
      text: s.pending_task_text,
      description: "",
      recurrence: s.pending_recurrence,
      type: s.pending_task_type || "periodic",
      startDate: s.pending_once_start_date || key(d, s.reset_at, s.utc_offset)
    }, d);
    if (!task) {
      if (!s.pending_task_text?.trim()) {
        return prompt(env, s, d, COPY.validation.taskNameRequired, "recurrence_text");
      }
      return prompt(env, s, d, COPY.validation.taskCreationFailed, "recurrence_text");
    }
    clearPendingFlow(s);
    return showCategory(env, s, category);
  }

  async function startNewTask(env, s, d) {
    const types = getTaskTypes().filter(item => item.ui?.creation);
    const rows = types.map(item => [{
      text: item.ui.sectionLabel,
      callback_data: "addtype:" + item.category
    }]);
    rows.push([{ text: COPY.buttons.back, callback_data: "home" }]);
    s.pending_action = "recurrence_type";
    await screen(env, s, COPY.prompts.chooseTaskType, { inline_keyboard: rows }, { tg, deleteMsg, save });
    return save(env, s);
  }

  function handlesCallback(data) {
    return data === "recurrence_description_empty" || data === "oncetoday" || data === "oncedate" ||
      ["addtype:", "rmonthday:", "ryearmonth:", "ryearday:", "rdateyear:",
        "rdatemonth:", "rdateday:", "periodunit:", "onceyear:", "oncemonth:", "onceday:"].some(prefix => data.startsWith(prefix));
  }

  async function handleCallback(env, s, data, d) {
    if (data === "recurrence_description_empty") {
      if (s.pending_action === "recurrence_description") {
        await finishNewTask(env, s, d);
      }
      return;
    }

    if (data.startsWith("addtype:")) {
      clearPendingFlow(s);
      const type = data.slice(8);
      const definition = getTaskTypes().find(item => item.category === type);
      if (!definition?.ui?.creation) return showCategory(env, s, d, type);
      s.current_task_category = type;
      s.return_view = "category";
      s.return_category = type;
      if (definition.type === "once") {
        s.pending_recurrence = null;
        s.pending_task_type = "once";
        s.pending_action = "recurrence_text";
        return prompt(env, s, d, COPY.prompts.taskName, "recurrence_text");
      }
      s.pending_task_type = "periodic";
      s.pending_recurrence = { type: "periodic", category: type };
      if (type === "daily") {
        s.pending_recurrence = {
          ...s.pending_recurrence,
          start_date: key(d, s.reset_at, s.utc_offset),
          unit: "day",
          value: 1
        };
        s.pending_action = "recurrence_text";
        return prompt(env, s, d, COPY.prompts.taskName, "recurrence_text");
      }
      return chooseDateUnit(env, s, d, type === "monthly" ? "monthly" :
        type === "yearly" ? "yearly" : "irregular");
    }

    if (data === "oncetoday") {
      if (s.pending_action !== "once_start_choice") return;
      s.pending_once_start_date = key(d, s.reset_at, s.utc_offset);
      return finishNewTask(env, s, d);
    }

    if (data === "oncedate") {
      if (s.pending_action !== "once_start_choice") return;
      const year = Number(key(d, s.reset_at, s.utc_offset).slice(0, 4));
      return dateChoices(env, s, d, COPY.prompts.chooseYear,
        Array.from({ length: 7 }, (_, i) => ({ label: year + i, value: year + i })),
        "onceyear:", 3);
    }

    if (data.startsWith("onceyear:")) {
      if (s.pending_action !== "recurrence_start_date") return;
      const year = Number(data.slice(9));
      const currentYear = Number(key(d, s.reset_at, s.utc_offset).slice(0, 4));
      if (!Number.isInteger(year) || year < currentYear || year > currentYear + 6) return;
      s.pending_date_year = year;
      const currentDate = key(d, s.reset_at, s.utc_offset);
      const currentMonth = Number(currentDate.slice(5, 7));
      const months = MONTHS.map((label, i) => ({ label, value: i + 1 }))
        .filter(item => year > currentYear || item.value >= currentMonth);
      return dateChoices(env, s, d, COPY.prompts.chooseMonth,
        months, "oncemonth:", 3);
    }

    if (data.startsWith("oncemonth:")) {
      if (s.pending_action !== "recurrence_start_date" || !s.pending_date_year) return;
      const month = Number(data.slice(10));
      if (month < 1 || month > 12) return;
      s.pending_date_month = month;
      const currentDate = key(d, s.reset_at, s.utc_offset);
      const firstDay = s.pending_date_year + "-" + String(month).padStart(2, "0") + "-01";
      const minimumDay = firstDay.slice(0, 7) === currentDate.slice(0, 7)
        ? Number(currentDate.slice(8, 10)) : 1;
      return dateChoices(env, s, d, COPY.prompts.chooseDay,
        Array.from({ length: monthDays(s.pending_date_year, month) - minimumDay + 1 },
          (_, i) => ({ label: minimumDay + i, value: minimumDay + i })),
        "onceday:", 7);
    }

    if (data.startsWith("onceday:")) {
      if (s.pending_action !== "recurrence_start_date" ||
          !s.pending_date_year || !s.pending_date_month) return;
      const year = s.pending_date_year;
      const month = s.pending_date_month;
      const day = Number(data.slice(8));
      if (day < 1 || day > monthDays(year, month)) return;
      const selected = year + "-" + String(month).padStart(2, "0") +
        "-" + String(day).padStart(2, "0");
      if (selected < key(d, s.reset_at, s.utc_offset)) return;
      s.pending_once_start_date = selected;
      s.pending_date_year = null;
      s.pending_date_month = null;
      return finishNewTask(env, s, d);
    }

    if (data.startsWith("rmonthday:")) {
      if (s.pending_action !== "recurrence_month_day") return;
      const day = Number(data.slice(10));
      const schedule = nextMonthlyStartDate(day, key(d, s.reset_at, s.utc_offset));
      if (!schedule) return showCategory(env, s, d, s.return_category);
      s.pending_recurrence = { ...s.pending_recurrence, ...schedule, unit: "month", value: 1 };
      s.pending_action = "recurrence_text";
      return prompt(env, s, d, COPY.prompts.taskName, "recurrence_text");
    }

    if (data.startsWith("ryearmonth:")) {
      if (s.pending_action !== "recurrence_year_date") return;
      const month = Number(data.slice(11));
      if (month < 1 || month > 12) return;
      s.pending_date_month = month;
      return dateChoices(env, s, d, COPY.prompts.chooseYearDay,
        Array.from({ length: monthDays(2000, month) }, (_, i) => ({ label: i + 1, value: i + 1 })),
        "ryearday:", 7);
    }

    if (data.startsWith("ryearday:")) {
      if (s.pending_action !== "recurrence_year_date") return;
      const day = Number(data.slice(9));
      const month = s.pending_date_month;
      const schedule = nextYearlyStartDate(month, day, key(d, s.reset_at, s.utc_offset));
      if (!schedule) return showCategory(env, s, d, s.return_category || s.current_task_category);
      s.pending_recurrence = { ...s.pending_recurrence, ...schedule, unit: "year", value: 1 };
      s.pending_date_month = null;
      s.pending_action = "recurrence_text";
      return prompt(env, s, d, COPY.prompts.taskName, "recurrence_text");
    }

    if (data.startsWith("rdateyear:")) {
      if (s.pending_action !== "recurrence_start_date") return;
      const year = Number(data.slice(10));
      const currentYear = Number(key(d, s.reset_at, s.utc_offset).slice(0, 4));
      if (year < currentYear || year > currentYear + 11) return;
      s.pending_date_year = year;
      return dateChoices(env, s, d, COPY.prompts.chooseMonth,
        MONTHS.map((label, i) => ({ label, value: i + 1 })), "rdatemonth:", 3);
    }

    if (data.startsWith("rdatemonth:")) {
      if (s.pending_action !== "recurrence_start_date" || !s.pending_date_year) return;
      const month = Number(data.slice(11));
      if (month < 1 || month > 12) return;
      s.pending_date_month = month;
      return dateChoices(env, s, d, COPY.prompts.chooseDay,
        Array.from({ length: monthDays(s.pending_date_year, month) },
          (_, i) => ({ label: i + 1, value: i + 1 })),
        "rdateday:", 7);
    }

    if (data.startsWith("rdateday:")) {
      if (s.pending_action !== "recurrence_start_date" ||
          !s.pending_date_year || !s.pending_date_month) return;
      const day = Number(data.slice(9));
      const year = s.pending_date_year;
      const month = s.pending_date_month;
      if (day < 1 || day > monthDays(year, month)) return;
      s.pending_recurrence = {
        ...s.pending_recurrence,
        start_date: year + "-" + String(month).padStart(2, "0") +
          "-" + String(day).padStart(2, "0")
      };
      s.pending_date_year = null;
      s.pending_date_month = null;
      s.pending_action = "recurrence_unit";
      await screen(env, s, COPY.prompts.recurrenceUnit, { inline_keyboard: [
        [{ text: "дни", callback_data: "periodunit:day" },
          { text: "недели", callback_data: "periodunit:week" }],
        [{ text: "месяцы", callback_data: "periodunit:month" },
          { text: "годы", callback_data: "periodunit:year" }],
        [{ text: COPY.buttons.back,
          callback_data: "category:" + (s.return_category || s.current_task_category || "daily") }]
      ] }, { tg, deleteMsg, save });
      return save(env, s);
    }

    if (data.startsWith("periodunit:")) {
      const unit = data.slice(11);
      if (!["day", "week", "month", "year"].includes(unit) ||
          s.pending_action !== "recurrence_unit") return;
      s.pending_recurrence = { ...s.pending_recurrence, unit };
      s.pending_action = "recurrence_value";
      return prompt(env, s, d,
        COPY.validation.recurrenceAmount(COPY.recurrence.units[unit]), "recurrence_value");
    }
  }

  function handlesMessage(s) {
    return ["recurrence_type", "recurrence_start_date", "recurrence_month_day", "recurrence_year_date",
      "recurrence_value", "recurrence_text", "recurrence_description", "once_start_choice"].includes(s.pending_action);
  }

  async function handleMessage(env, s, text, d) {
    if (s.pending_action === "recurrence_type" ||
        ["recurrence_start_date", "recurrence_month_day", "recurrence_year_date", "once_start_choice"].includes(s.pending_action)) {
      return save(env, s);
    }
    if (s.pending_action === "recurrence_value") {
      const value = Number(text);
      if (!/^\d+$/.test(text) || !Number.isSafeInteger(value) || value < 1 || value > 100000) {
        return prompt(env, s, d, COPY.validation.recurrenceValue, "recurrence_value");
      }
      s.pending_recurrence = { ...s.pending_recurrence, value };
      s.pending_action = "recurrence_text";
      return prompt(env, s, d, COPY.prompts.taskName, "recurrence_text");
    }
    if (s.pending_action === "recurrence_text") {
      if (text.length > 180) return prompt(env, s, d, COPY.validation.nameTooLong, "recurrence_text");
      s.pending_task_text = text;
      if (s.pending_task_type === "once") {
        s.pending_action = "once_start_choice";
        await screen(env, s, COPY.prompts.onceStartDate, { inline_keyboard: [
          [{ text: COPY.buttons.today, callback_data: "oncetoday" },
            { text: COPY.buttons.setDate, callback_data: "oncedate" }],
          [{ text: COPY.buttons.back, callback_data: "category:once" }]
        ] }, { tg, deleteMsg, save });
        return save(env, s);
      }
      return finishNewTask(env, s, d);
    }
    if (s.pending_action === "recurrence_description") {
      // Complete legacy in-progress creations without treating the next message as a description.
      return finishNewTask(env, s, d);
    }
  }

  return { startNewTask, handlesCallback, handleCallback, handlesMessage, handleMessage };
}
