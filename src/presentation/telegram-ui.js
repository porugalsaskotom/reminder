import {
  taskType, taskState, taskDueAt, pendingTasks as pending, getTaskTypes
} from "../domain/recurrence.js";
import { dayKey as key, isWithinTimeWindow as active, formatTime as fmt, formatDuration as it } from "../utils/time.js";\nimport { COPY, recurrenceLabel } from "./copy.js";

import {
  taskType, taskState, taskDueAt, pendingTasks as pending, getTaskTypes
} from "../domain/recurrence.js";
import { dayKey as key, isWithinTimeWindow as active, formatTime as fmt, formatDuration as it } from "../utils/time.js";\nimport { COPY, recurrenceLabel } from "./copy.js";

function recurrenceLabel(recurrence) {
  const value = recurrence.value;
  const forms = {
    day: value % 10 === 1 && value % 100 !== 11 ? "день" :
      value % 10 >= 2 && value % 10 <= 4 && (value % 100 < 12 || value % 100 > 14) ? "дня" : "дней",
    week: value % 10 === 1 && value % 100 !== 11 ? "неделю" :
      value % 10 >= 2 && value % 10 <= 4 && (value % 100 < 12 || value % 100 > 14) ? "недели" : "недель",
    month: value % 10 === 1 && value % 100 !== 11 ? "месяц" :
      value % 10 >= 2 && value % 10 <= 4 && (value % 100 < 12 || value % 100 > 14) ? "месяца" : "месяцев",
    year: value % 10 === 1 && value % 100 !== 11 ? "год" :
      value % 10 >= 2 && value % 10 <= 4 && (value % 100 < 12 || value % 100 > 14) ? "года" : "лет"
  };
  if (value === 1) {
    return {
      day: "раз в день",
      week: "раз в неделю",
      month: "раз в месяц",
      year: "раз в год"
    }[recurrence.unit];
  }
  return "раз в " + value + " " + forms[recurrence.unit];
}

function taskScheduleLabel(recurrence) {
  if (recurrence.type !== "periodic") return "";
  const [year, month, day] = recurrence.start_date.split("-").map(Number);
  if (recurrence.category === "daily") return "";
  if (recurrence.category === "monthly") {
    return String(recurrence.anchor_day ?? day).padStart(2, "0") + ": ";
  }
  if (recurrence.category === "yearly") {
    const anchorMonth = recurrence.anchor_month ?? month;
    const anchorDay = recurrence.anchor_day ?? day;
    return String(anchorMonth).padStart(2, "0") + "." +
      String(anchorDay).padStart(2, "0") + ": ";
  }
  return recurrenceLabel(recurrence) + ": ";
}

export function formatTaskLabel(task, state, date) {
  const status = taskState(task, state, date);
  const mark = status === "done" ? "✓ " : status === "waiting" ? "◷ " : "";
  return mark + taskScheduleLabel(taskType(task)) + task.text;
}

function estimate(s, d) {
  if (!pending(s, d).length) return COPY.settings.none;
  if (!s.enabled) return COPY.settings.paused;
  if (s.paused_day === key(d, s.reset_at, s.utc_offset)) return COPY.settings.pausedUntilTomorrow;
  let due = s.last_reminder_at
    ? new Date(s.last_reminder_at).getTime() + s.interval * 60000
    : d.getTime();
  due = Math.max(due, d.getTime());
  let x = new Date(Math.ceil(due / 900000) * 900000);
  for (let i = 0; i < 96; i++) {
    if (active(x, s.start, s.end, s.utc_offset)) return fmt(x, s.utc_offset);
    x = new Date(x.getTime() + 900000);
  }
  return COPY.settings.notCalculated;
}

function homeKb(s) {
  const rows = pending(s).map(t => [{ text: t.text, callback_data: "currenttask:" + t.id }]);
  rows.push([{ text: COPY.buttons.settings, callback_data: "settings" }]);
  return { inline_keyboard: rows };
}

function settingsText(s, d) {
  return "следующее уведомление: " + estimate(s, d) +
    "\nинтервал уведомлений: " + it(s.interval) +
    "\nвремя уведомлений: " + s.start + "-" + s.end +
    "\nвремя начала периода: " + s.reset_at +
    "\nчасовой пояс: " + (s.utc_offset || "+04:00");
}

function settingsKb(s) {
  return { inline_keyboard: [
    [{ text: COPY.buttons.interval, callback_data: "setinterval" }, { text: COPY.buttons.time, callback_data: "sethours" }],
    [{ text: COPY.buttons.periodStart, callback_data: "setreset" }, { text: COPY.buttons.timezone, callback_data: "settimezone" }],
    [{ text: COPY.buttons.pause, callback_data: "pause" }, { text: COPY.buttons.resume, callback_data: "resume" }],
    [{ text: COPY.buttons.back, callback_data: "home" }]
  ] };
}

async function screen(env, s, text, keyboard, deps) {
  if (s.screen_message_id) {
    try {
      await deps.tg(env, "editMessageText", {
        chat_id: env.CHAT_ID, message_id: s.screen_message_id,
        text, reply_markup: keyboard
      });
      return;
    } catch (error) {
      if (String(error).includes("message is not modified")) return;
    }
  }
  const result = await deps.tg(env, "sendMessage", {
    chat_id: env.CHAT_ID, text, reply_markup: keyboard
  });
  s.screen_message_id = result.message_id;
}

async function cleanOldScreens(env, s, deps) {
  const ids = [
    ...(s.section_message_ids || []), s.screen_message_id, s.settings_message_id,
    s.all_tasks_message_id, s.list_message_ids?.daily, s.main_message_id,
    s.reminder_message_id
  ];
  for (const id of new Set(ids)) if (id) await deps.deleteMsg(env, id);
  s.screen_message_id = null;
  s.section_message_ids = [];
  s.settings_message_id = null;
  s.all_tasks_message_id = null;
  s.list_message_ids = {};
  s.main_message_id = null;
  s.reminder_message_id = null;
}

async function showTaskCategory(env, s, d, category, deps) {
  const definition = getTaskTypes().find(item => item.category === category);
  if (!definition) return showHome(env, s, d, deps);
  await cleanOldScreens(env, s, deps);
  const tasks = definition.sortTasks(s.tasks.filter(task =>
    taskType(task).category === category
  ), d, s);
  const rows = tasks.map(task => [{
    text: formatTaskLabel(task, s, d),
    callback_data: "task:" + task.id
  }]);
  const list = await deps.tg(env, "sendMessage", {
    chat_id: env.CHAT_ID,
    text: COPY.buttons.tasks,
    reply_markup: { inline_keyboard: rows }
  });
  const add = await deps.tg(env, "sendMessage", {
    chat_id: env.CHAT_ID,
    text: COPY.buttons.add,
    reply_markup: { inline_keyboard: [[{
      text: "➕",
      callback_data: "addtype:" + category
    }], [{ text: "←", callback_data: "home" }]] }
  });
  s.section_message_ids = [list.message_id, add.message_id];
  s.screen_message_id = null;
  s.current_task_category = category;
  await deps.save(env, s);
}

async function showCurrentTasks(env, s, d, deps) {
  await cleanOldScreens(env, s, deps);
  const tasks = pending(s, d).sort((a, b) =>
    (taskDueAt(a, s, d) ?? 0) - (taskDueAt(b, s, d) ?? 0) || a.id - b.id
  );
  const rows = tasks.map(task => [{
    text: task.text,
    callback_data: "currenttask:" + task.id
  }]);
  const message = await deps.tg(env, "sendMessage", {
    chat_id: env.CHAT_ID,
    text: "задачи",
    reply_markup: { inline_keyboard: rows }
  });
  s.section_message_ids = [message.message_id];
  s.screen_message_id = null;
  await deps.save(env, s);
}

async function showHome(env, s, d, deps) {
  await deps.tg(env, "setMyCommands", { commands: [
    { command: "current_tasks", description: COPY.menu.current },
    { command: "one_off_tasks", description: COPY.menu.once },
    { command: "daily_tasks", description: COPY.menu.daily },
    { command: "monthly_tasks", description: COPY.menu.monthly },
    { command: "yearly_tasks", description: COPY.menu.yearly },
    { command: "irregular_tasks", description: COPY.menu.irregular },
    { command: "settings", description: COPY.menu.settings }
  ] });
  s.menu_configured = true;
  return showCurrentTasks(env, s, d, deps);
}

async function showSettings(env, s, d, deps) {
  await cleanOldScreens(env, s, deps);
  await screen(env, s, settingsText(s, d), settingsKb(s), deps);
  await deps.save(env, s);
}

async function showAll(env, s, d, deps) {
  return showHome(env, s, d, deps);
}

export {
  estimate, homeKb, settingsText, settingsKb,
  screen, cleanOldScreens, showTaskCategory, showCurrentTasks, showHome, showSettings, showAll
};
