import { taskState, getTaskTypes, nextMonthlyStartDate, nextYearlyStartDate } from "../domain/recurrence.js";
import { clock, dayKey as key, parseUtcOffset } from "../utils/time.js";
import {
  createTask, renameTask, toggleTaskCompletion, removeTask, updateTaskDescription
} from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";


export function createMessageHandler(context) {
const { tg, deleteMsg, save, ui, screen, showHome, showSettings, showTaskCategory, showCategory, clearPendingFlow, intervalArg, prompt, dateChoices, monthDays, MONTHS, chooseDateUnit, showTaskDetail, finishNewTask, taskState, getTaskTypes, nextMonthlyStartDate, nextYearlyStartDate, clock, key, parseUtcOffset, createTask, renameTask, toggleTaskCompletion, removeTask, updateTaskDescription, COPY } = context;
return async function message(env,s,m,d){await deleteMsg(env,m.message_id);let text=(m.text||"").trim();if(!text)return;let command=text.split(/\s+/)[0].split("@")[0].toLowerCase();if(command==="/current_tasks"){clearPendingFlow(s);return showHome(env,s,d,{tg,deleteMsg,save})}if(command==="/settings"){clearPendingFlow(s);return showSettings(env,s,d,{tg,deleteMsg,save})}if(command==="/one_off_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"once")}
if(command==="/daily_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"daily")}
if(command==="/monthly_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"monthly")}
if(command==="/yearly_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"yearly")}
if(command==="/irregular_tasks"){clearPendingFlow(s);return showCategory(env,s,d,"irregular")}if(command==="/start"||command==="/home"){clearPendingFlow(s);return showHome(env,s,d,{tg,deleteMsg,save})}
if(s.pending_action==="editname"){if(text.length>180)return prompt(env,s,d,COPY.validation.nameTooLong,"editname");let t=s.tasks.find(t=>t.id===s.editing_task_id);if(!t){clearPendingFlow(s);return showCategory(env,s,d)}renameTask(s,s.editing_task_id,text);clearPendingFlow(s);return showTaskDetail(env,s,t,d)}
if(s.pending_action==="editdescription"){let description=["—","-",COPY.prompts.skipWord].includes(text.toLowerCase())?"":text;if(description.length>1000)return prompt(env,s,d,COPY.validation.descriptionTooLong,"editdescription");let t=updateTaskDescription(s,s.editing_task_id,description);clearPendingFlow(s);if(!t)return showCategory(env,s,d);return showTaskDetail(env,s,t,d,"all")}
if(["recurrence_start_date","recurrence_month_day","recurrence_year_date"].includes(s.pending_action))return save(env,s);
if(s.pending_action==="recurrence_value"){
  const value=Number(text);
  if(!/^\d+$/.test(text)||!Number.isSafeInteger(value)||value<1||value>100000)
    return prompt(env,s,d,COPY.validation.recurrenceValue,"recurrence_value");
  s.pending_recurrence={...s.pending_recurrence,value};
  s.pending_action="recurrence_text";
  return prompt(env,s,d,COPY.prompts.taskName,"recurrence_text");
}
if(s.pending_action==="recurrence_text"){
  if(text.length>180)return prompt(env,s,d,COPY.validation.nameTooLong,"recurrence_text");
  s.pending_task_text=text;
  s.pending_action="recurrence_description";
  await screen(env,s,COPY.prompts.taskDescription,{inline_keyboard:[
    [{text:COPY.buttons.skip,callback_data:"recurrence_description_empty"}],
    [{text:COPY.buttons.back,callback_data:"category:"+(s.return_category||s.current_task_category||"daily")}]
  ]},{tg,deleteMsg,save});
  return save(env,s);
}
if(s.pending_action==="recurrence_description"){
  if(text.length>1000)return prompt(env,s,d,COPY.validation.descriptionTooLong,"recurrence_description");
  return finishNewTask(env,s,text,d);
}
if(s.pending_action==="settimezone"){if(parseUtcOffset(text)===null)return prompt(env,s,d,COPY.validation.invalidTimezone,"settimezone");s.utc_offset=text}
else if(s.pending_action==="setinterval"){let v=intervalArg(text);if(!v)return prompt(env,s,d,COPY.validation.invalidInterval,"setinterval");s.interval=v}
else if(s.pending_action==="sethours"){let a=/^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(text);if(!a||clock(a[1])===null||clock(a[2])===null)return prompt(env,s,d,COPY.validation.invalidHours,"sethours");s.start=a[1];s.end=a[2]}
else if(s.pending_action==="setreset"){if(clock(text)===null)return prompt(env,s,d,COPY.validation.invalidReset,"setreset");s.reset_at=text;s.current_day=key(d,s.reset_at,s.utc_offset)}
let back=s.return_view==="category"?showCategory:showSettings;let category=s.return_category||s.current_task_category;clearPendingFlow(s);return back(env,s,d,category)};
}
