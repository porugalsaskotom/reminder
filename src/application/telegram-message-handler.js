import { renameTask, updateTaskDescription } from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";


export function createMessageHandler(context) {
const { tg, deleteMsg, save, showHome, showSettings, showCategory, clearPendingFlow, prompt, showTaskDetail, taskCreation, settingsFlow } = context;
return async function message(env,s,m,d){await deleteMsg(env,m.message_id);let text=(m.text||"").trim();if(!text)return;let command=text.split(/\s+/)[0].split("@")[0].toLowerCase();if(command==="/current_tasks"){clearPendingFlow(s);return showHome(env,s,d,{tg,deleteMsg,save})}if(command==="/settings"){clearPendingFlow(s);return showSettings(env,s,d,{tg,deleteMsg,save})}if(command==="/one_off_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"once")}
if(command==="/daily_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"daily")}
if(command==="/monthly_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"monthly")}
if(command==="/yearly_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"yearly")}
if(command==="/irregular_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"irregular")}if(command==="/start"||command==="/home"){clearPendingFlow(s);return showHome(env,s,d,{tg,deleteMsg,save})}
if(s.pending_action==="editname"){if(text.length>180)return prompt(env,s,d,COPY.validation.nameTooLong,"editname");let t=s.tasks.find(t=>t.id===s.editing_task_id);if(!t){clearPendingFlow(s);return showCategory(env,s,d)}renameTask(s,s.editing_task_id,text);clearPendingFlow(s);return showTaskDetail(env,s,t,d)}
if(s.pending_action==="editdescription"){let description=["—","-",COPY.prompts.skipWord].includes(text.toLowerCase())?"":text;if(description.length>1000)return prompt(env,s,d,COPY.validation.descriptionTooLong,"editdescription");let t=updateTaskDescription(s,s.editing_task_id,description);clearPendingFlow(s);if(!t)return showCategory(env,s,d);return showTaskDetail(env,s,t,d,"all")}
if (taskCreation.handlesMessage(s)) return taskCreation.handleMessage(env, s, text, d);
if (settingsFlow.handlesMessage(s)) return settingsFlow.handleMessage(env, s, text, d);
let back=s.return_view==="category"?showCategory:showSettings;let category=s.return_category||s.current_task_category;clearPendingFlow(s);return back(env,s,d,category)};
