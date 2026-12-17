import { taskState, taskNotificationsPaused } from "../domain/recurrence.js";
import { COPY } from "../presentation/copy.js";
import { createCallbackHandler } from "./telegram-callback-handler.js";
import { createMessageHandler } from "./telegram-message-handler.js";
import { createTaskCreationFlow } from "./task-creation-flow.js";
import { createTaskEndFlow } from "./task-end-flow.js";
import { createSettingsFlow } from "./settings-flow.js";

export function createTelegramHandlers({ tg, deleteMsg, save, ui }) {
  const { screen, showHome, showSettings, showTaskCategory, configureCommands } = ui;

  const showCategory = (env, s, d, category = s.current_task_category) =>
    showTaskCategory(env, s, d, category, { tg, deleteMsg, save });

  function clearPendingFlow(s) {
    s.pending_action = null;
    s.pending_recurrence = null;
    s.pending_task_type = null;
    s.pending_task_text = null;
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
      : action.startsWith("recurrence_")
        ? "category:" + (
          s.pending_task_type === "once"
            ? "once"
            : s.pending_recurrence?.category || s.current_task_category || "daily"
        )
        : "settings";

    await screen(env, s, text, {
      inline_keyboard: [[{ text: COPY.buttons.back, callback_data: cancel }]]
    }, { tg, deleteMsg, save });
    await save(env, s);
  }

  async function showTaskDetail(env, s, task, d, origin = "all") {
    const status = taskState(task, s, d);
    const title = ui.formatTaskLabel(task, s, d, { showPause: false });
    const endTime = typeof task.ends_at === "string" && Number.isFinite(Date.parse(task.ends_at))
      ? ui.formatDateTime(new Date(task.ends_at), s.utc_offset)
      : "бессрочно";
    const body = title + (task.description ? "\n\n" + task.description : "") +
      "\n\nсрок окончания: " + endTime +
      "\nследующее уведомление: " + ui.taskNextNotificationText(task, s, d);
    const rows = [];

    if (origin === "all") {
      rows.push([
        { text: COPY.buttons.editName, callback_data: "taskeditname:" + task.id },
        { text: COPY.buttons.editDescription, callback_data: "taskeditdescription:" + task.id }
      ]);
      rows.push([{ text: COPY.buttons.endDate, callback_data: "taskend:" + task.id + ":all" }]);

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
      rows.push([{ text: COPY.buttons.endDate, callback_data: "taskend:" + task.id + ":home" }]);
      if (status !== "waiting") {
        rows.push([
          { text: status === "done" ? "↶" : "✓", callback_data: "tasktogglehome:" + task.id },
          { text: COPY.buttons.delete, callback_data: "taskdeletehome:" + task.id }
        ]);
      } else {
        rows.push([{ text: COPY.buttons.delete, callback_data: "taskdeletehome:" + task.id }]);
      }
      rows.push([{
        text: taskNotificationsPaused(task, d) ? COPY.buttons.resume : COPY.buttons.pause,
        callback_data: (taskNotificationsPaused(task, d) ? "taskresume:" : "taskpause:") + task.id + ":home"
      }]);
      rows.push([{ text: COPY.buttons.back, callback_data: "home" }]);
    }

    await screen(env, s, body, { inline_keyboard: rows }, { tg, deleteMsg, save });
    return save(env, s);
  }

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
    tg, deleteMsg, save, ui, screen, showHome, configureCommands, showSettings, showCategory,
    clearPendingFlow, prompt, showTaskDetail, taskCreation, taskEndFlow, settingsFlow
  };

  return {
    callback: createCallbackHandler(context),
    message: createMessageHandler(context)
  };
}
