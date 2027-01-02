import { renameTask, updateTaskDescription } from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";

export function createMessageHandler(context) {
  const {
    tg, deleteMsg, save, showHome, configureCommands, showSettings, showCategory, showTaskTypes,
    clearPendingFlow, prompt, showTaskDetail, returnToFlowOrigin, taskCreation, manualTaskFlow, taskEndFlow, settingsFlow
  } = context;

  async function showHomeFromCommand(env, s, d) {
    return showHome(env, s, d, { tg, deleteMsg, save });
  }

  const commandRoutes = {
    "/current": showHomeFromCommand,
    "/new": (env, s, d) => taskCreation.startNewTask(env, s, d),
    "/tasks": (env, s, d) => showTaskTypes(env, s, d, { tg, deleteMsg, save }),
    "/settings": (env, s, d) => showSettings(env, s, d, { tg, deleteMsg, save }),
    "/one_off": (env, s, d) => showCategory(env, s, d, "once"),
    "/daily": (env, s, d) => showCategory(env, s, d, "daily"),
    "/monthly": (env, s, d) => showCategory(env, s, d, "monthly"),
    "/yearly": (env, s, d) => showCategory(env, s, d, "yearly"),
    "/irregular": (env, s, d) => showCategory(env, s, d, "irregular"),
    "/manual": (env, s, d) => showCategory(env, s, d, "manual"),
    // Keep the previous command identifiers working for messages sent from old shortcuts.
    "/current_tasks": showHomeFromCommand,
    "/one_off_tasks": (env, s, d) => showCategory(env, s, d, "once"),
    "/daily_tasks": (env, s, d) => showCategory(env, s, d, "daily"),
    "/monthly_tasks": (env, s, d) => showCategory(env, s, d, "monthly"),
    "/yearly_tasks": (env, s, d) => showCategory(env, s, d, "yearly"),
    "/irregular_tasks": (env, s, d) => showCategory(env, s, d, "irregular"),
    "/start": showHomeFromCommand,
    "/home": showHomeFromCommand
  };

  async function handleCommand(command, env, s, d) {
    const route = commandRoutes[command];
    if (!route) return false;
    if (command === "/new" && !s.flow_message_id) {
      s.flow_message_id = s.current_view === "home" || s.current_view === "category"
        ? s.section_message_ids?.[0] || s.screen_message_id || null
        : s.screen_message_id || s.section_message_ids?.[0] || null;
      s.flow_origin_screen_message_id = s.screen_message_id || null;
      s.flow_origin_text = "";
      s.flow_origin_keyboard = null;
      s.flow_origin_category = s.current_view === "category" ? s.current_task_category : null;
      s.flow_origin_view = s.current_view || "home";
      s.flow_origin_task_id = s.current_task_detail_id;
      s.flow_origin_detail_origin = s.current_task_detail_origin;
    }
    clearPendingFlow(s);
    try {
      await configureCommands(env, { tg });
    } catch (error) {
      // A menu refresh must not prevent the requested screen from opening.
    }
    return route(env, s, d);
  }

  return async function message(env, s, m, d) {
    await deleteMsg(env, m.message_id);
    const text = (m.text || "").trim();
    if (!text) return;

    const command = text.split(/\s+/)[0].split("@")[0].toLowerCase();
    const commandResult = await handleCommand(command, env, s, d);
    if (commandResult !== false) return commandResult;

    if (s.pending_action === "editname") {
      if (text.length > 180) return prompt(env, s, d, COPY.validation.nameTooLong, "editname");
      const task = s.tasks.find(task => task.id === s.editing_task_id);
      if (!task) {
        clearPendingFlow(s);
        return showCategory(env, s, d);
      }
      renameTask(s, s.editing_task_id, text);
      clearPendingFlow(s);
      return returnToFlowOrigin(env, s, d);
    }

    if (s.pending_action === "editdescription") {
      const description = ["—", "-", COPY.prompts.skipWord].includes(text.toLowerCase()) ? "" : text;
      if (description.length > 1000) {
        return prompt(env, s, d, COPY.validation.descriptionTooLong, "editdescription");
      }
      const task = updateTaskDescription(s, s.editing_task_id, description);
      clearPendingFlow(s);
      if (!task) return showCategory(env, s, d);
      return returnToFlowOrigin(env, s, d);
    }

    if (manualTaskFlow.handlesMessage(s)) {
      return manualTaskFlow.handleMessage(env, s, text, d);
    }
    if (taskEndFlow.handlesMessage(s)) {
      return taskEndFlow.handleMessage(env, s, text, d);
    }
    if (taskCreation.handlesMessage(s)) {
      return taskCreation.handleMessage(env, s, text, d);
    }
    if (settingsFlow.handlesMessage(s)) {
      return settingsFlow.handleMessage(env, s, text, d);
    }

    const returnView = s.return_view;
    const category = s.return_category || s.current_task_category;
    clearPendingFlow(s);
    if (returnView === "category") return showCategory(env, s, d, category);
    return showSettings(env, s, d, { tg, deleteMsg, save });
  };
}
