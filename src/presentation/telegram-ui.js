import {
  taskType, taskState, taskDueAt, pendingTasks as pending, getTaskTypes, taskNotificationsPaused, globalNotificationsPaused, taskNextOccurrenceAt
} from "../domain/recurrence.js";
import { dayKey, dayStart, isWithinTimeWindow as active, formatTime as fmt, formatDateTime, formatDuration as it } from "../utils/time.js";
import { COPY, recurrenceLabel } from "./copy.js";

function taskScheduleLabel(recurrence, task) {
  if (recurrence.type === "manual" && task?.next_due_at) {
    const [year, month, day] = task.next_due_at.split("-");
    return day + "." + month + "." + year + ": ";
  }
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

export function formatTaskLabel(task, state, date, { showPause = true, minimal = false } = {}) {
  if (minimal) return task.text;
  const status = taskState(task, state, date);
  const mark = status === "done" ? "✓ " : status === "waiting" ? "◷ " : "";
  const paused = showPause && taskNotificationsPaused(task, date) ? "Ⅱ " : "";
  return paused + mark + taskScheduleLabel(taskType(task), task) + task.text;
}

function estimate(s, d) {
  if (!pending(s, d).length) return COPY.settings.none;
  if (!s.enabled) return COPY.settings.paused;
  if (globalNotificationsPaused(s, d)) {
    return s.paused_until ? COPY.settings.pausedUntilWeek : COPY.settings.pausedUntilTomorrow;
  }
  const lastReminderAt = s.last_reminder_at ? Date.parse(s.last_reminder_at) : NaN;
  let due = Number.isFinite(lastReminderAt)
    ? lastReminderAt + s.interval * 60000
    : d.getTime();
  due = Math.max(due, d.getTime());
  let x = new Date(Math.ceil(due / 900000) * 900000);
  for (let i = 0; i < 96; i++) {
    if (active(x, s.start, s.end, s.utc_offset)) return fmt(x, s.utc_offset);
    x = new Date(x.getTime() + 900000);
  }
  return COPY.settings.notCalculated;
}

function nextEffectiveDayStart(s, d) {
  const effectiveDay = dayKey(d, s.reset_at, s.utc_offset);
  const nextDay = new Date(effectiveDay + "T00:00:00Z");
  nextDay.setUTCDate(nextDay.getUTCDate() + 1);
  return dayStart(nextDay.toISOString().slice(0, 10), s.utc_offset, s.reset_at);
}

function nextReminderAt(s, d, notBefore) {
  if (!s.enabled) return null;
  let due = Math.max(d.getTime(), notBefore);
  const lastReminderAt = s.last_reminder_at ? Date.parse(s.last_reminder_at) : NaN;
  if (Number.isFinite(lastReminderAt)) {
    due = Math.max(due, lastReminderAt + s.interval * 60000);
  }
  let candidate = new Date(Math.ceil(due / 900000) * 900000);
  for (let i = 0; i < 96; i++) {
    if (active(candidate, s.start, s.end, s.utc_offset)) return candidate;
    candidate = new Date(candidate.getTime() + 900000);
  }
  return null;
}

export function nextTaskNotificationAt(task, s, d) {
  if (task?.notifications_paused_until === "forever") return null;
  let notBefore = taskNextOccurrenceAt(task, s, d);
  if (notBefore === null) return null;

  const taskPauseUntil = typeof task.notifications_paused_until === "string"
    ? Date.parse(task.notifications_paused_until)
    : NaN;
  if (Number.isFinite(taskPauseUntil)) notBefore = Math.max(notBefore, taskPauseUntil);

  if (!s.enabled) return null;
  const globalPauseUntil = typeof s.paused_until === "string"
    ? Date.parse(s.paused_until)
    : NaN;
  if (Number.isFinite(globalPauseUntil)) notBefore = Math.max(notBefore, globalPauseUntil);
  if (s.paused_day === dayKey(d, s.reset_at, s.utc_offset)) {
    notBefore = Math.max(notBefore, nextEffectiveDayStart(s, d));
  }
  return nextReminderAt(s, d, notBefore);
}

export function taskNextNotificationText(task, s, d) {
  const next = nextTaskNotificationAt(task, s, d);
  return next ? formatDateTime(next, s.utc_offset) : COPY.settings.none;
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
  // When a flow starts from a list message, the separate contextual-actions
  // message must be removed so the flow continues in a single Telegram message.
  if (s.flow_message_id && s.screen_message_id && s.screen_message_id !== s.flow_message_id) {
    await deps.deleteMsg(env, s.screen_message_id);
    s.screen_message_id = null;
  }
  const previousMessageId = s.flow_message_id || s.screen_message_id;
  if (previousMessageId) {
    try {
      await deps.tg(env, "editMessageText", {
        chat_id: env.CHAT_ID, message_id: previousMessageId,
        text, reply_markup: keyboard
      });
      if (s.flow_message_id) s.screen_message_id = s.flow_message_id;
      return;
    } catch (error) {
      if (String(error).includes("message is not modified")) return;
    }
  }
  const result = await deps.tg(env, "sendMessage", {
    chat_id: env.CHAT_ID, text, reply_markup: keyboard
  });
  if (previousMessageId) await deps.deleteMsg(env, previousMessageId);
  s.screen_message_id = result.message_id;
  if (s.flow_message_id || (s.flow_origin_text !== null && s.flow_origin_view)) {
    s.flow_message_id = result.message_id;
  }
}

async function editOrReplaceMessage(env, messageId, text, keyboard, deps) {
  try {
    await deps.tg(env, "editMessageText", {
      chat_id: env.CHAT_ID, message_id: messageId, text, reply_markup: keyboard
    });
    return messageId;
  } catch (error) {
    if (String(error).includes("message is not modified")) return messageId;
    const replacement = await deps.tg(env, "sendMessage", {
      chat_id: env.CHAT_ID, text, reply_markup: keyboard
    });
    try { await deps.deleteMsg(env, messageId); } catch {}
    return replacement.message_id;
  }
}

async function cleanOldScreens(env, s, deps) {
  const ids = [...(s.section_message_ids || []), s.screen_message_id, s.flow_origin_screen_message_id];
  for (const id of new Set(ids)) if (id && id !== s.flow_message_id) await deps.deleteMsg(env, id);
  s.screen_message_id = null;
  s.section_message_ids = [];
}

async function showTaskCategory(env, s, d, category, deps) {
  const definition = getTaskTypes().find(item => item.category === category);
  if (!definition) return showHome(env, s, d, deps);
  await cleanOldScreens(env, s, deps);
  const tasks = definition.sortTasks(s.tasks.filter(task =>
    taskType(task).category === category && (category === "manual" || taskState(task, s, d) !== "waiting")
  ), d, s);
  const rows = tasks.map(task => [{
    text: formatTaskLabel(task, s, d),
    callback_data: "task:" + task.id
  }]);
  rows.push([{ text: "➕", callback_data: "addtype:" + category }]);
  let list;
  if (s.flow_message_id) {
    const messageId = await editOrReplaceMessage(env, s.flow_message_id, definition.ui.sectionLabel + " задачи",
      { inline_keyboard: rows }, deps);
    list = { message_id: messageId };
    s.flow_message_id = null;
    s.flow_origin_screen_message_id = null;
    s.flow_origin_text = null;
    s.flow_origin_keyboard = null;
    s.flow_origin_category = null;
    s.flow_origin_view = null;
    s.flow_origin_task_id = null;
    s.flow_origin_detail_origin = null;
  } else {
    list = await deps.tg(env, "sendMessage", { chat_id: env.CHAT_ID, text: definition.ui.sectionLabel + " задачи",
      reply_markup: { inline_keyboard: rows } });
  }
  s.section_message_ids = [list.message_id];
  s.screen_message_id = null;
  s.current_task_category = category;
  s.current_view = "category";
  await screen(env, s, "действия", {
    inline_keyboard: [[{ text: COPY.buttons.back, callback_data: "categories" }]]
  }, deps);
  await deps.save(env, s);
}

async function showTaskTypes(env, s, d, deps) {
  await cleanOldScreens(env, s, deps);
  const rows = getTaskTypes().map(item => [{
    text: item.ui.sectionLabel,
    callback_data: "category:" + item.category
  }]);
  rows.push([{ text: COPY.buttons.back, callback_data: "home" }]);
  await screen(env, s, "все задачи", { inline_keyboard: rows }, deps);
  s.current_view = "types";
  s.flow_message_id = null;
  s.flow_origin_screen_message_id = null;
  s.flow_origin_text = null;
  s.flow_origin_keyboard = null;
  s.flow_origin_category = null;
  s.flow_origin_view = null;
  s.flow_origin_task_id = null;
  s.flow_origin_detail_origin = null;
  await deps.save(env, s);
}

async function showCurrentTasks(env, s, d, deps) {
  await cleanOldScreens(env, s, deps);
  const tasks = pending(s, d).sort((a, b) =>
    (taskDueAt(a, s, d) ?? 0) - (taskDueAt(b, s, d) ?? 0) || a.id - b.id
  );
  const rows = tasks.map(task => [{
    text: formatTaskLabel(task, s, d, { minimal: true }),
    callback_data: "currenttask:" + task.id
  }]);
  rows.push([{ text: "➕", callback_data: "newtask" }]);
  let message;
  if (s.flow_message_id) {
    const messageId = await editOrReplaceMessage(env, s.flow_message_id, "текущие задачи",
      { inline_keyboard: rows }, deps);
    message = { message_id: messageId };
    s.flow_message_id = null;
    s.flow_origin_screen_message_id = null;
    s.flow_origin_text = null;
    s.flow_origin_keyboard = null;
    s.flow_origin_category = null;
    s.flow_origin_view = null;
    s.flow_origin_task_id = null;
    s.flow_origin_detail_origin = null;
  } else {
    message = await deps.tg(env, "sendMessage", { chat_id: env.CHAT_ID, text: "текущие задачи",
      reply_markup: { inline_keyboard: rows } });
  }
  s.section_message_ids = [message.message_id];
  s.screen_message_id = null;
  s.current_view = "home";
  await deps.save(env, s);
}

async function configureCommands(env, deps) {
  const commands = [
    { command: "current", description: COPY.menu.current },
    { command: "tasks", description: COPY.menu.categories },
    { command: "settings", description: COPY.menu.settings }
  ];
  await deps.tg(env, "setMyCommands", { commands });
  await deps.tg(env, "setMyCommands", { commands, language_code: "ru" });
}

async function showHome(env, s, d, deps) {
  return showCurrentTasks(env, s, d, deps);
}

async function showSettings(env, s, d, deps) {
  await cleanOldScreens(env, s, deps);
  await screen(env, s, settingsText(s, d), settingsKb(s), deps);
  s.current_view = "settings";
  s.flow_message_id = null;
  s.flow_origin_screen_message_id = null;
  s.flow_origin_text = null;
  s.flow_origin_keyboard = null;
  s.flow_origin_category = null;
  s.flow_origin_view = null;
  s.flow_origin_task_id = null;
  s.flow_origin_detail_origin = null;
  await deps.save(env, s);
}

export {
  estimate, formatDateTime, settingsText, settingsKb, configureCommands,
  screen, cleanOldScreens, showTaskCategory, showTaskTypes, showCurrentTasks, showHome, showSettings
};
