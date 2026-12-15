import { getTaskTypes } from "../domain/recurrence.js";
import { toggleTaskCompletion, removeTask } from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";

export function createCallbackHandler(context) {
  const {
    tg, deleteMsg, save, screen, showHome, showSettings, showCategory,
    clearPendingFlow, prompt, showTaskDetail, taskCreation, settingsFlow
  } = context;

  return async function callback(env, s, c, d) {
    try {
      await tg(env, "answerCallbackQuery", { callback_query_id: c.id });
    } catch (e) {}

    const data = c.data || "";

    if (data === "noop") return;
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

    if (data.startsWith("done:")) {
      const task = s.tasks.find(task => task.id === +data.slice(5));
      clearPendingFlow(s);
      if (task) toggleTaskCompletion(s, task.id, d);
      s.last_reminder_at = null;
      return showHome(env, s, d, { tg, deleteMsg, save });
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
      if (task) toggleTaskCompletion(s, task.id, d);
      s.last_reminder_at = null;
      return showHome(env, s, d, { tg, deleteMsg, save });
    }

    if (data.startsWith("tasktoggleall:")) {
      const task = s.tasks.find(task => task.id === +data.slice(14));
      clearPendingFlow(s);
      if (!task) return showCategory(env, s, d);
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

    if (data.startsWith("tasktoggle:")) {
      toggleTaskCompletion(s, +data.slice(11), d);
      return showCategory(env, s, d);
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
            callback_data: fromHome ? "home" : "category:" + (s.current_task_category || "once")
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

    if (data === "remove") {
      clearPendingFlow(s);
      s.return_view = "category";
      s.pending_action = "remove";
      const rows = s.tasks.map(task => [{
        text: task.text,
        callback_data: "del:" + task.id
      }]);
      rows.push([{
        text: COPY.buttons.back,
        callback_data: "settings"
      }]);
      await screen(env, s, COPY.prompts.chooseTaskToDelete, {
        inline_keyboard: rows
      }, { tg, deleteMsg, save });
      return save(env, s);
    }

    if (data.startsWith("del:")) {
      removeTask(s, +data.slice(4));
      clearPendingFlow(s);
      return showCategory(env, s, d);
    }

    return showSettings(env, s, d, { tg, deleteMsg, save });
  };
}
