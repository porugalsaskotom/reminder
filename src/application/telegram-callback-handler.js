import { taskState, getTaskTypes, nextMonthlyStartDate, nextYearlyStartDate } from "../domain/recurrence.js";
import { clock, dayKey as key, parseUtcOffset } from "../utils/time.js";
import {
  createTask, renameTask, toggleTaskCompletion, removeTask, updateTaskDescription
} from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";


export function createCallbackHandler(context) {
const { tg, deleteMsg, save, ui, screen, showHome, showSettings, showTaskCategory, showCategory, clearPendingFlow, intervalArg, prompt, showTaskDetail, taskCreation } = context;
return async function callback(env,s,c,d){try{await tg(env,"answerCallbackQuery",{callback_query_id:c.id})}catch(e){}let x=c.data||"";
if(x==="noop")return;
if (taskCreation.handlesCallback(x)) return taskCreation.handleCallback(env, s, x, d);
if(x==="home"){clearPendingFlow(s);return showHome(env,s,d,{tg,deleteMsg,save});}
if(x==="pause"){return screen(env,s,COPY.prompts.pause,{inline_keyboard:[[{text:COPY.prompts.pauseToday,callback_data:"pause_until_tomorrow"}],[{text:COPY.prompts.pauseForever,callback_data:"pause_forever"}],[{text:COPY.buttons.back,callback_data:"settings"}]]},{tg,deleteMsg,save})}
if(x==="pause_until_tomorrow"){s.enabled=true;s.paused_day=key(d,s.reset_at,s.utc_offset);s.last_reminder_at=null;return showSettings(env,s,d,{tg,deleteMsg,save})}
if(x==="pause_forever"){s.enabled=false;s.paused_day=null;s.last_reminder_at=null;return showSettings(env,s,d,{tg,deleteMsg,save})}
if(x==="settings"){clearPendingFlow(s);return showSettings(env,s,d,{tg,deleteMsg,save});}
if(x.startsWith("category:")){const category=x.slice(9);if(!getTaskTypes().some(item=>item.category===category)){clearPendingFlow(s);return showHome(env,s,d,{tg,deleteMsg,save});}clearPendingFlow(s);s.current_task_category=category;return showCategory(env,s,d,category);}
if(x==="all"){clearPendingFlow(s);return showHome(env,s,d,{tg,deleteMsg,save});}
if(x.startsWith("done:")){let t=s.tasks.find(t=>t.id===+x.slice(5));clearPendingFlow(s);if(t)toggleTaskCompletion(s,t.id,d);s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("currenttask:")){let t=s.tasks.find(t=>t.id===+x.slice(12));clearPendingFlow(s);if(!t)return showHome(env,s,d,{tg,deleteMsg,save});return showTaskDetail(env,s,t,d,"home")}
if(x.startsWith("tasktogglehome:")){let t=s.tasks.find(t=>t.id===+x.slice(15));clearPendingFlow(s);if(t)toggleTaskCompletion(s,t.id,d);s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("tasktoggleall:")){let t=s.tasks.find(t=>t.id===+x.slice(14));clearPendingFlow(s);if(!t)return showCategory(env,s,d);toggleTaskCompletion(s,t.id,d);return showTaskDetail(env,s,t,d,"all")}
if(x.startsWith("task:")){let t=s.tasks.find(t=>t.id===+x.slice(5));clearPendingFlow(s);if(!t)return showCategory(env,s,d);return showTaskDetail(env,s,t,d)}
if(x.startsWith("taskeditdescription:")){let id=+x.slice(20),t=s.tasks.find(t=>t.id===id);if(!t){clearPendingFlow(s);return showCategory(env,s,d)}s.editing_task_id=id;s.pending_action="editdescription";return prompt(env,s,d,COPY.prompts.editTaskDescription,"editdescription")}
if(x.startsWith("taskeditname:")){let id=+x.slice(13),t=s.tasks.find(t=>t.id===id);if(!t){clearPendingFlow(s);return showCategory(env,s,d)}s.editing_task_id=id;s.pending_action="editname";return prompt(env,s,d,COPY.prompts.editTaskName,"editname")}
if(x.startsWith("tasktoggle:")){toggleTaskCompletion(s,+x.slice(11),d);return showCategory(env,s,d)}
if(x.startsWith("taskdeletehome:")||x.startsWith("taskdelete:")){clearPendingFlow(s);let fromHome=x.startsWith("taskdeletehome:"),id=+x.slice(fromHome?15:11),t=s.tasks.find(t=>t.id===id);if(!t)return fromHome?showHome(env,s,d,{tg,deleteMsg,save}):showCategory(env,s,d);await screen(env,s,COPY.prompts.deleteTask(t.text),{inline_keyboard:[[{text:COPY.buttons.confirmDelete,callback_data:(fromHome?"taskdelconfirmhome:":"taskdelconfirm:")+id}],[{text:COPY.buttons.back,callback_data:fromHome?"home":"category:"+(s.current_task_category||"once")}]]},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("taskdelconfirmhome:")){let id=+x.slice(19);removeTask(s,id);clearPendingFlow(s);return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("taskdelconfirm:")){let id=+x.slice(15);removeTask(s,id);clearPendingFlow(s);return showCategory(env,s,d)}
if(x==="remove"){clearPendingFlow(s);s.return_view="category";s.pending_action="remove";let rows=s.tasks.map(t=>[{text:t.text,callback_data:"del:"+t.id}]);rows.push([{text:COPY.buttons.back,callback_data:"settings"}]);await screen(env,s,COPY.prompts.chooseTaskToDelete,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("del:")){removeTask(s,+x.slice(4));clearPendingFlow(s);return showCategory(env,s,d)}
if(x==="setinterval"){clearPendingFlow(s);s.return_view="settings";return prompt(env,s,d,COPY.prompts.interval,"setinterval")}
if(x==="sethours"){clearPendingFlow(s);s.return_view="settings";return prompt(env,s,d,COPY.prompts.hours,"sethours")}
if(x==="setreset"){clearPendingFlow(s);s.return_view="settings";return prompt(env,s,d,COPY.prompts.reset,"setreset")}
if(x==="settimezone"){clearPendingFlow(s);s.return_view="settings";return prompt(env,s,d,COPY.prompts.timezone,"settimezone")}
if(x==="resume"){s.enabled=true;s.paused_day=null;s.last_reminder_at=null;return showSettings(env,s,d,{tg,deleteMsg,save})}return showSettings(env,s,d,{tg,deleteMsg,save})};
}
