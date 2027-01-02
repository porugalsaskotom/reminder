import { taskState, taskNotificationsPaused } from "../domain/recurrence.js";
import { COPY } from "../presentation/copy.js";
import { createCallbackHandler } from "./telegram-callback-handler.js";
import { createMessageHandler } from "./telegram-message-handler.js";
import { createTaskCreationFlow } from "./task-creation-flow.js";
import { createTaskEndFlow } from "./task-end-flow.js";
import { createManualTaskFlow } from "./manual-task-flow.js";
import { createSettingsFlow } from "./settings-flow.js";

export function createTelegramHandlers({ tg, deleteMsg, save, ui }) {
  const { screen, showHome, showSettings, showTaskCategory, showTaskTypes, configureCommands } = ui;

  const showCategory = (env, s, d, category = s.current_task_category) =>
    showTaskCategory(env, s, d, category, { tg, deleteMsg, save });

  function clearPendingFlow(s) {
    s.pending_action = null;
    s.pending_recurrence = null;
    s.pending_task_type = null;
    s.pending_task_text = null;
    s.pending_once_start_date = null;
    s.manual_flow_task_id = null;
    s.manual_flow_mode = null;
    s.manual_flow_origin = null;
    s.pending_date_year = null;
    s.pending_date_month = null;
    s.pending_end_date = null;
    s.editing_task_id = null;
    s.return_view = null;
    s.return_category = null;
  }

  async function prompt(env, s, d, text, action) {
    s.pending_action = action;
    const cancel = (action === "editdescription" || action === "editname") && s.editing_task_id
      ? "task:" + s.editing_task_id
      : action.startsWith("recurrence_") || action.startsWith("manual_")
        ? "category:" + (
          s.pending_task_type === "once"
            ? "once"
            : s.pending_recurrence?.category || s.current_task_category || (action.startsWith("manual_") ? "manual" : "daily")
        )
        : "settings";

    const rows = action === "editdescription"
      ? [[{ text: "🚫", callback_data: "descriptionempty" }]] : [];
    rows.push([{ text: COPY.buttons.back, callback_data: "flowcancel" }]);
    await screen(env, s, text, { inline_keyboard: rows }, { tg, deleteMsg, save });
    await save(env, s);
  }

  async function showTaskDetail(env, s, task, d, origin = "all") {
    const status = taskState(task, s, d);
    const title = ui.formatTaskLabel(task, s, d, { showPause: false });
    const endTime = typeof task.ends_at === "string" && Number.isFinite(Date.parse(task.ends_at))
      ? ui.formatDateTime(new Date(task.ends_at), s.utc_offset)
      : "бессрочно";
    const body = title + (task.description ? "\n\n" + task.description : "") +
      (task.type === "manual" ? "" : "\n\nсрок окончания: " + endTime) +
      "\nследующее уведомление: " + ui.taskNextNotificationText(task, s, d);
    const rows = [];

    if (origin === "all") {
      rows.push([
        { text: COPY.buttons.editName, callback_data: "taskeditname:" + task.id },
        { text: COPY.buttons.editDescription, callback_data: "taskeditdescription:" + task.id }
      ]);
      if (task.type !== "manual") rows.push([{ text: COPY.buttons.endDate, callback_data: "taskend:" + task.id + ":all" }]);
      if (task.type === "manual" && status !== "done") rows.push([{ text: COPY.buttons.manualEditDate, callback_data: "manualeditdate:" + task.id }]);

      const actions = [];
      if (status !== "waiting") {
        actions.push({
          text: status === "done" ? "↶" : "✓",
          callback_data: "tasktoggleall:" + task.id
        });
      }
      actions.push({ text: "🗑", callback_data: "taskdelete:" + task.id });
      actions.push({
        text: taskNotificationsPaused(task, d) ? COPY.buttons.resume : COPY.buttons.pause,
        callback_data: (taskNotificationsPaused(task, d) ? "taskresume:" : "taskpause:") + task.id + ":all"
      });
      rows.push(actions, [{
        text: COPY.buttons.back,
        callback_data: "category:" + (s.return_category || s.current_task_category || "daily")
      }]);
    } else {
      if (status !== "waiting") {
        rows.push([{
          text: status === "done" ? "↶" : "✓",
          callback_data: "tasktogglehome:" + task.id
        }]);
      }
      rows.push([{
        text: taskNotificationsPaused(task, d) ? COPY.buttons.resume : COPY.buttons.pause,
        callback_data: (taskNotificationsPaused(task, d) ? "taskresume:" : "taskpause:") + task.id + ":home"
      }]);
      rows.push([{ text: COPY.buttons.back, callback_data: "home" }]);
    }

    await screen(env, s, body, { inline_keyboard: rows }, { tg, deleteMsg, save });
    s.flow_message_id = null;
    s.flow_origin_text = null;
    s.flow_origin_keyboard = null;
    return save(env, s);
  }

  const manualTaskFlow = createManualTaskFlow({
    tg, deleteMsg, save, screen, showCategory, showTaskDetail, clearPendingFlow, prompt
  });
  const taskCreation = createTaskCreationFlow({
    tg, deleteMsg, save, screen, showCategory, clearPendingFlow, prompt
  });
  const taskEndFlow = createTaskEndFlow({
    tg, deleteMsg, save, screen, clearPendingFlow, showTaskDetail
  });
  const settingsFlow = createSettingsFlow({
    tg, deleteMsg, save, screen, showSettings, showCategory, clearPendingFlow, prompt
  });

  const context = {
    tg, deleteMsg, save, ui, screen, showHome, configureCommands, showSettings, showCategory, showTaskTypes,
    clearPendingFlow, prompt, showTaskDetail, taskCreation, manualTaskFlow, taskEndFlow, settingsFlow
  };

  return {
    callback: createCallbackHandler(context),
    message: createMessageHandler(context)
  };
}
