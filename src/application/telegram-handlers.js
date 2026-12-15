import { taskState } from "../domain/recurrence.js";
import { COPY } from "../presentation/copy.js";
import { createCallbackHandler } from "./telegram-callback-handler.js";
import { createMessageHandler } from "./telegram-message-handler.js";
import { createTaskCreationFlow } from "./task-creation-flow.js";
import { createSettingsFlow } from "./settings-flow.js";

export function createTelegramHandlers({ tg, deleteMsg, save, ui }) {
  const { screen, showHome, showSettings, showTaskCategory } = ui;
const showCategory = (env,s,d,category=s.current_task_category) => showTaskCategory(env,s,d,category,{tg,deleteMsg,save});
function clearPendingFlow(s) {
  s.pending_action = null;
  s.pending_recurrence = null;
  s.pending_task_type = null;
  s.pending_task_text = null;
  s.pending_year_month = null;
  s.pending_date_year = null;
  s.pending_date_month = null;
  s.editing_task_id = null;
  s.return_view = null;
  s.return_category = null;
}
async function prompt(env,s,d,text,action){s.pending_action=action;let cancel=(action==="editdescription"||action==="editname")&&s.editing_task_id?"task:"+s.editing_task_id:action.startsWith("recurrence_")?"category:"+((s.pending_task_type==="once")?"once":(s.pending_recurrence?.category||s.current_task_category||"daily")):"settings";await screen(env,s,text,{inline_keyboard:[[{text:COPY.buttons.back,callback_data:cancel}]]},{tg,deleteMsg,save});await save(env,s)}
async function showTaskDetail(env,s,t,d,origin="all"){let st=taskState(t,s,d);let title=ui.formatTaskLabel(t,s,d);let body=title+(t.description?"\n\n"+t.description:"");let rows=[];if(origin==="all"){rows.push([{text:COPY.buttons.editName,callback_data:"taskeditname:"+t.id},{text:COPY.buttons.editDescription,callback_data:"taskeditdescription:"+t.id}]);let actions=[];if(st!=="waiting")actions.push({text:st==="done"?"↶":"✓",callback_data:(origin==="home"?"tasktogglehome:":"tasktoggleall:")+t.id});actions.push({text:"🗑",callback_data:"taskdelete:"+t.id});rows.push(actions,[{text:COPY.buttons.back,callback_data:"category:"+(s.return_category||s.current_task_category||"daily")}]);}else{if(st!=="waiting")rows.push([{text:st==="done"?"↶":"✓",callback_data:"tasktogglehome:"+t.id},{text:COPY.buttons.delete,callback_data:"taskdeletehome:"+t.id}]);else rows.push([{text:COPY.buttons.delete,callback_data:"taskdeletehome:"+t.id}]);rows.push([{text:COPY.buttons.back,callback_data:"home"}]);}await screen(env,s,body,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}



  const taskCreation = createTaskCreationFlow({
    tg, deleteMsg, save, screen, showCategory, clearPendingFlow, prompt
  });
  const settingsFlow = createSettingsFlow({
    tg, deleteMsg, save, screen, showSettings, showCategory, clearPendingFlow, prompt
  });
  const context = {
    tg, deleteMsg, save, ui, screen, showHome, showSettings, showTaskCategory, showCategory,
    clearPendingFlow, prompt, showTaskDetail, taskCreation, settingsFlow
  };
  return {
    callback: createCallbackHandler(context),
    message: createMessageHandler(context)
  };
}
