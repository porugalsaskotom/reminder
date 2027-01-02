import { getTaskTypes } from "../domain/recurrence.js";
import { toggleTaskCompletion, removeTask, pauseTaskNotifications, resumeTaskNotifications, updateTaskDescription } from "./task-use-cases.js";
import { dayKey, dayStart, nextWeekStart } from "../utils/time.js";
import { pauseOptionsKeyboard } from "./pause-options.js";
import { COPY } from "../presentation/copy.js";

export function createCallbackHandler(context) {
  const {
    tg, deleteMsg, save, screen, showHome, showSettings, showCategory, showTaskTypes,
    clearPendingFlow, prompt, showTaskDetail, returnToFlowOrigin, taskCreation, manualTaskFlow, taskEndFlow, settingsFlow
  } = context;

  return async function callback(env, s, c, d) {
    try {
      await tg(env, "answerCallbackQuery", { callback_query_id: c.id });
    } catch (e) {}

    const data = c.data || "";

    if (data === "flowcancel") {
      const messageId = s.flow_message_id || c.message?.message_id;
      const originText = s.flow_origin_text;
      const originKeyboard = s.flow_origin_keyboard;
      const originScreenMessageId = s.flow_origin_screen_message_id;
      clearPendingFlow(s);
      if (messageId && originText) {
        await tg(env, "editMessageText", { chat_id: env.CHAT_ID, message_id: messageId,
          text: originText, reply_markup: originKeyboard || { inline_keyboard: [] } });
        s.screen_message_id = originScreenMessageId || null;
      } else {
        s.flow_message_id = messageId || null;
        if (s.flow_origin_view === "category" && s.flow_origin_category) {
          await showCategory(env, s, d, s.flow_origin_category);
        } else if (s.flow_origin_view === "settings") {
          await showSettings(env, s, d, { tg, deleteMsg, save });
        } else if (s.flow_origin_view === "types") {
          await showTaskTypes(env, s, d, { tg, deleteMsg, save });
        } else if (s.flow_origin_view === "task_detail" && s.flow_origin_task_id) {
          const task = s.tasks.find(item => item.id === s.flow_origin_task_id);
          if (task) await showTaskDetail(env, s, task, d, s.flow_origin_detail_origin || "all");
          else await showHome(env, s, d, { tg, deleteMsg, save });
        } else {
          await showHome(env, s, d, { tg, deleteMsg, save });
        }
      }
      s.flow_message_id = null;
      s.flow_origin_screen_message_id = null;
      s.flow_origin_text = null;
      s.flow_origin_keyboard = null;
      s.flow_origin_category = null;
      s.flow_origin_view = null;
      s.flow_origin_task_id = null;
      s.flow_origin_detail_origin = null;
      await save(env, s);
      return;
    }

    const startsFlow = data === "newtask" || data.startsWith("addtype:") ||
      data.startsWith("taskeditname:") || data.startsWith("taskeditdescription:") ||
      data.startsWith("taskend:") || ["setinterval", "sethours", "setreset", "settimezone"].includes(data) ||
      data.startsWith("manualeditdate:");
    const manualToggle = data.startsWith("tasktogglehome:") || data.startsWith("tasktoggleall:");
    const toggleTaskId = manualToggle ? Number(data.split(":")[1]) : null;
    const startsManualCompletion = manualToggle && s.tasks.some(task => task.id === toggleTaskId && task.type === "manual" && !task.completed_at);
    if ((startsFlow || startsManualCompletion) && !s.flow_message_id && c.message) {
      s.flow_message_id = c.message.message_id;
      s.flow_origin_screen_message_id = s.screen_message_id || null;
      s.flow_origin_text = c.message.text || "";
      s.flow_origin_keyboard = c.message.reply_markup || { inline_keyboard: [] };
      s.flow_origin_view = s.current_view || null;
      s.flow_origin_category = s.current_view === "category" ? s.current_task_category : null;
      s.flow_origin_task_id = s.current_task_detail_id;
      s.flow_origin_detail_origin = s.current_task_detail_origin;
    }

    if (data === "descriptionempty") {
      const task = s.tasks.find(item => item.id === s.editing_task_id);
      if (!task) { clearPendingFlow(s); return showHome(env, s, d, { tg, deleteMsg, save }); }
      updateTaskDescription(s, task.id, "");
      clearPendingFlow(s);
      return returnToFlowOrigin(env, s, d);
    }

    if (data === "noop") return;
    if (manualTaskFlow.handlesCallback(data)) {
      return manualTaskFlow.handleCallback(env, s, data, d);
    }
    if (taskEndFlow.handlesCallback(data)) {
      return taskEndFlow.handleCallback(env, s, data, d);
    }
    if (taskCreation.handlesCallback(data)) {
      return taskCreation.handleCallback(env, s, data, d);
    }

    if (data === "home") {
      clearPendingFlow(s);
      return showHome(env, s, d, { tg, deleteMsg, save });
    }

    if (settingsFlow.handlesCallback(data)) {
      return settingsFlow.handleCallback(env, s, data, d);
    }

    if (data === "categories") {
      clearPendingFlow(s);
      return showTaskTypes(env, s, d, { tg, deleteMsg, save });
    }

    if (data === "newtask") {
      clearPendingFlow(s);
      return taskCreation.startNewTask(env, s, d);
    }

    if (data === "settings") {
      clearPendingFlow(s);
      return showSettings(env, s, d, { tg, deleteMsg, save });
    }

    if (data.startsWith("category:")) {
      const category = data.slice(9);
      if (!getTaskTypes().some(item => item.category === category)) {
        clearPendingFlow(s);
        return showHome(env, s, d, { tg, deleteMsg, save });
      }
      clearPendingFlow(s);
      s.current_task_category = category;
      return showCategory(env, s, d, category);
    }

    if (data === "all") {
      clearPendingFlow(s);
      return showHome(env, s, d, { tg, deleteMsg, save });
    }

    if (data.startsWith("taskpause:")) {
      const [, idText, source = "all"] = data.split(":");
      const id = Number(idText);
      const task = s.tasks.find(item => item.id === id);
      const origin = source === "home" ? "home" : "all";
      if (!task) return showCategory(env, s, d);
      return screen(env, s, COPY.prompts.pause, pauseOptionsKeyboard({
        pauseToday: "taskpausetoday:" + id + ":" + origin,
        pauseWeek: "taskpauseweek:" + id + ":" + origin,
        pauseForever: "taskpauseforever:" + id + ":" + origin,
        back: "taskpausecancel:" + id + ":" + origin
      }), { tg, deleteMsg, save });
    }

    if (data.startsWith("taskpausetoday:")) {
      const [, idText, source = "all"] = data.split(":");
      const id = Number(idText);
      const task = s.tasks.find(item => item.id === id);
      if (!task) return showCategory(env, s, d);
      const effectiveDay = dayKey(d, s.reset_at, s.utc_offset);
      const nextDay = new Date(effectiveDay + "T00:00:00Z");
      nextDay.setUTCDate(nextDay.getUTCDate() + 1);
      const until = new Date(dayStart(nextDay.toISOString().slice(0, 10), s.utc_offset, s.reset_at)).toISOString();
      pauseTaskNotifications(s, id, until);
      return showTaskDetail(env, s, task, d, source === "home" ? "home" : "all");
    }

    if (data.startsWith("taskpauseweek:")) {
      const [, idText, source = "all"] = data.split(":");
      const id = Number(idText);
      const task = s.tasks.find(item => item.id === id);
      if (!task) return showCategory(env, s, d);
      const until = new Date(nextWeekStart(d, s.reset_at, s.utc_offset)).toISOString();
      pauseTaskNotifications(s, id, until);
      return showTaskDetail(env, s, task, d, source === "home" ? "home" : "all");
    }

    if (data.startsWith("taskpauseforever:")) {
      const [, idText, source = "all"] = data.split(":");
      const id = Number(idText);
      const task = s.tasks.find(item => item.id === id);
      const origin = source === "home" ? "home" : "all";
      if (!task) return showCategory(env, s, d);
      return screen(env, s, COPY.prompts.pauseTaskForever(task.text), {
        inline_keyboard: [
          [{ text: COPY.buttons.confirmPauseForever, callback_data: "taskpauseconfirm:" + id + ":" + origin }],
          [{ text: COPY.buttons.back, callback_data: "taskpausecancel:" + id + ":" + origin }]
        ]
      }, { tg, deleteMsg, save });
    }

    if (data.startsWith("taskpauseconfirm:")) {
      const [, idText, source = "all"] = data.split(":");
      const id = Number(idText);
      const task = s.tasks.find(item => item.id === id);
      if (!task) return showCategory(env, s, d);
      pauseTaskNotifications(s, id, "forever");
      return showTaskDetail(env, s, task, d, source === "home" ? "home" : "all");
    }

    if (data.startsWith("taskpausecancel:")) {
      const [, idText, source = "all"] = data.split(":");
      const task = s.tasks.find(item => item.id === Number(idText));
      if (!task) return showCategory(env, s, d);
      return showTaskDetail(env, s, task, d, source === "home" ? "home" : "all");
    }

    if (data.startsWith("taskresume:")) {
      const [, idText, source = "all"] = data.split(":");
      const id = Number(idText);
      const task = s.tasks.find(item => item.id === id);
      if (!task) return showCategory(env, s, d);
      resumeTaskNotifications(s, id);
      return showTaskDetail(env, s, task, d, source === "home" ? "home" : "all");
    }

    if (data.startsWith("currenttask:")) {
      const task = s.tasks.find(task => task.id === +data.slice(12));
      clearPendingFlow(s);
      if (!task) return showHome(env, s, d, { tg, deleteMsg, save });
      return showTaskDetail(env, s, task, d, "home");
    }

    if (data.startsWith("tasktogglehome:")) {
      const task = s.tasks.find(task => task.id === +data.slice(15));
      clearPendingFlow(s);
      if (task?.type === "manual" && task.completed_at) {
        toggleTaskCompletion(s, task.id, d);
        return showHome(env, s, d, { tg, deleteMsg, save });
      }
      if (task?.type === "manual") return manualTaskFlow.startCompletion(env, s, task, d, "home");
      if (task) toggleTaskCompletion(s, task.id, d);
      return showHome(env, s, d, { tg, deleteMsg, save });
    }

    if (data.startsWith("tasktoggleall:")) {
      const task = s.tasks.find(task => task.id === +data.slice(14));
      clearPendingFlow(s);
      if (!task) return showCategory(env, s, d);
      if (task.type === "manual" && task.completed_at) {
        toggleTaskCompletion(s, task.id, d);
        return showTaskDetail(env, s, task, d, "all");
      }
      if (task.type === "manual") return manualTaskFlow.startCompletion(env, s, task, d, "all");
      toggleTaskCompletion(s, task.id, d);
      return showTaskDetail(env, s, task, d, "all");
    }

    if (data.startsWith("task:")) {
      const task = s.tasks.find(task => task.id === +data.slice(5));
      clearPendingFlow(s);
      if (!task) return showCategory(env, s, d);
      return showTaskDetail(env, s, task, d);
    }

    if (data.startsWith("taskeditdescription:")) {
      const id = +data.slice(20);
      const task = s.tasks.find(task => task.id === id);
      if (!task) {
        clearPendingFlow(s);
        return showCategory(env, s, d);
      }
      s.editing_task_id = id;
      s.pending_action = "editdescription";
      return prompt(env, s, d, COPY.prompts.editTaskDescription, "editdescription");
    }

    if (data.startsWith("taskeditname:")) {
      const id = +data.slice(13);
      const task = s.tasks.find(task => task.id === id);
      if (!task) {
        clearPendingFlow(s);
        return showCategory(env, s, d);
      }
      s.editing_task_id = id;
      s.pending_action = "editname";
      return prompt(env, s, d, COPY.prompts.editTaskName, "editname");
    }

    if (data.startsWith("taskdeletehome:") || data.startsWith("taskdelete:")) {
      clearPendingFlow(s);
      const fromHome = data.startsWith("taskdeletehome:");
      const id = +data.slice(fromHome ? 15 : 11);
      const task = s.tasks.find(task => task.id === id);
      if (!task) {
        return fromHome
          ? showHome(env, s, d, { tg, deleteMsg, save })
          : showCategory(env, s, d);
      }

      await screen(env, s, COPY.prompts.deleteTask(task.text), {
        inline_keyboard: [
          [{
            text: COPY.buttons.confirmDelete,
            callback_data: (fromHome ? "taskdelconfirmhome:" : "taskdelconfirm:") + id
          }],
          [{
            text: COPY.buttons.back,
            callback_data: fromHome ? "currenttask:" + id : "task:" + id
          }]
        ]
      }, { tg, deleteMsg, save });
      return save(env, s);
    }

    if (data.startsWith("taskdelconfirmhome:")) {
      const id = +data.slice(19);
      removeTask(s, id);
      clearPendingFlow(s);
      return showHome(env, s, d, { tg, deleteMsg, save });
    }

    if (data.startsWith("taskdelconfirm:")) {
      const id = +data.slice(15);
      removeTask(s, id);
      clearPendingFlow(s);
      return showCategory(env, s, d);
    }

    return;
  };
}
