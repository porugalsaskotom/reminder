import { taskState, getTaskTypes, nextMonthlyStartDate, nextYearlyStartDate } from "../domain/recurrence.js";
import { clock, dayKey as key, parseUtcOffset } from "../utils/time.js";
import {
  createTask, renameTask, toggleTaskCompletion, removeTask, updateTaskDescription
} from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";


export function createCallbackHandler(context) {
const { tg, deleteMsg, save, ui, screen, showHome, showSettings, showTaskCategory, showCategory, clearPendingFlow, intervalArg, prompt, dateChoices, monthDays, MONTHS, chooseDateUnit, showTaskDetail, finishNewTask, taskState, getTaskTypes, nextMonthlyStartDate, nextYearlyStartDate, clock, key, parseUtcOffset, createTask, renameTask, toggleTaskCompletion, removeTask, updateTaskDescription, COPY } = context;
return async function callback(env,s,c,d){try{await tg(env,"answerCallbackQuery",{callback_query_id:c.id})}catch(e){}let x=c.data||"";
if(x==="noop")return;
if(x==="recurrence_description_empty"){
  if(s.pending_action!=="recurrence_description")return;
  return finishNewTask(env,s,"",d);
}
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
if(x.startsWith("addtype:")){
  clearPendingFlow(s);
  const type=x.slice(8);
  const definition=getTaskTypes().find(item=>item.category===type);
  if(!definition?.ui?.creation)return showHome(env,s,d,{tg,deleteMsg,save});
  s.current_task_category=type;
  s.return_view="category";
  s.return_category=type;
  if (definition.type === "once") {
    s.pending_recurrence = null;
    s.pending_task_type = "once";
    s.pending_action = "recurrence_text";
    return prompt(env,s,d,COPY.prompts.taskName,"recurrence_text");
  }
  s.pending_task_type = "periodic";
  s.pending_recurrence={type:"periodic",category:type};
  if(type==="daily"){
    s.pending_recurrence={...s.pending_recurrence,start_date:key(d,s.reset_at,s.utc_offset),unit:"day",value:1};
    s.pending_action="recurrence_text";
    return prompt(env,s,d,COPY.prompts.taskName,"recurrence_text");
  }
  if(type==="monthly") return chooseDateUnit(env,s,d,"monthly");
  if(type==="yearly") return chooseDateUnit(env,s,d,"yearly");
  return chooseDateUnit(env,s,d,"irregular");
}
if(x.startsWith("rmonthday:")){
  if(s.pending_action!=="recurrence_month_day")return;
  const day=Number(x.slice(10));
  const schedule=nextMonthlyStartDate(day,key(d,s.reset_at,s.utc_offset));
  if(!schedule)return showCategory(env,s,d,s.return_category);
  s.pending_recurrence={...s.pending_recurrence,...schedule,unit:"month",value:1};
  s.pending_action="recurrence_text";
  return prompt(env,s,d,COPY.prompts.taskName,"recurrence_text");
}
if(x.startsWith("ryearmonth:")){
  if(s.pending_action!=="recurrence_year_date")return;
  const month=Number(x.slice(11));
  if(month<1||month>12)return;
  s.pending_date_month=month;
  return dateChoices(env,s,d,COPY.prompts.chooseYearDay,Array.from({length:monthDays(2000,month)},(_,i)=>({label:i+1,value:i+1})),"ryearday:",7);
}
if(x.startsWith("ryearday:")){
  if(s.pending_action!=="recurrence_year_date")return;
  const day=Number(x.slice(9)),month=s.pending_date_month;
  const schedule=nextYearlyStartDate(month,day,key(d,s.reset_at,s.utc_offset));
  if(!schedule)return showCategory(env,s,d,s.return_category||s.current_task_category);
  s.pending_recurrence={...s.pending_recurrence,...schedule,unit:"year",value:1};
  s.pending_date_month=null;s.pending_action="recurrence_text";
  return prompt(env,s,d,COPY.prompts.taskName,"recurrence_text");
}
if(x.startsWith("rdateyear:")){
  if(s.pending_action!=="recurrence_start_date")return;
  const year=Number(x.slice(10));
  const currentYear=Number(key(d,s.reset_at,s.utc_offset).slice(0,4));
  if(year<currentYear||year>currentYear+11)return;
  s.pending_date_year=year;
  return dateChoices(env,s,d,COPY.prompts.chooseMonth,MONTHS.map((label,i)=>({label,value:i+1})),"rdatemonth:",3);
}
if(x.startsWith("rdatemonth:")){
  if(s.pending_action!=="recurrence_start_date"||!s.pending_date_year)return;
  const month=Number(x.slice(11));
  if(month<1||month>12)return;
  s.pending_date_month=month;
  return dateChoices(env,s,d,COPY.prompts.chooseDay,Array.from({length:monthDays(s.pending_date_year,month)},(_,i)=>({label:i+1,value:i+1})),"rdateday:",7);
}
if(x.startsWith("rdateday:")){
  if(s.pending_action!=="recurrence_start_date"||!s.pending_date_year||!s.pending_date_month)return;
  const day=Number(x.slice(9)),year=s.pending_date_year,month=s.pending_date_month;
  if(day<1||day>monthDays(year,month))return;
  s.pending_recurrence={...s.pending_recurrence,start_date:year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0")};
  s.pending_date_year=null;s.pending_date_month=null;s.pending_action="recurrence_unit";
  await screen(env,s,COPY.prompts.recurrenceUnit,{inline_keyboard:[
    [{text:"дни",callback_data:"periodunit:day"},{text:"недели",callback_data:"periodunit:week"}],
    [{text:"месяцы",callback_data:"periodunit:month"},{text:"годы",callback_data:"periodunit:year"}],
    [{text:COPY.buttons.back,callback_data:"category:"+(s.return_category||s.current_task_category||"daily")}]
  ]},{tg,deleteMsg,save});
  return save(env,s);
}
if(x.startsWith("periodunit:")){
  const unit=x.slice(11);
  if(!["day","week","month","year"].includes(unit)||s.pending_action!=="recurrence_unit")return;
  s.pending_recurrence={...s.pending_recurrence,unit};
  s.pending_action="recurrence_value";
  return prompt(env,s,d,COPY.validation.recurrenceAmount(COPY.recurrence.units[unit]),"recurrence_value");
}
if(x==="remove"){clearPendingFlow(s);s.return_view="category";s.pending_action="remove";let rows=s.tasks.map(t=>[{text:t.text,callback_data:"del:"+t.id}]);rows.push([{text:COPY.buttons.back,callback_data:"settings"}]);await screen(env,s,COPY.prompts.chooseTaskToDelete,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("del:")){removeTask(s,+x.slice(4));clearPendingFlow(s);return showCategory(env,s,d)}
if(x==="setinterval"){clearPendingFlow(s);s.return_view="settings";return prompt(env,s,d,COPY.prompts.interval,"setinterval")}
if(x==="sethours"){clearPendingFlow(s);s.return_view="settings";return prompt(env,s,d,COPY.prompts.hours,"sethours")}
if(x==="setreset"){clearPendingFlow(s);s.return_view="settings";return prompt(env,s,d,COPY.prompts.reset,"setreset")}
if(x==="settimezone"){clearPendingFlow(s);s.return_view="settings";return prompt(env,s,d,COPY.prompts.timezone,"settimezone")}
if(x==="resume"){s.enabled=true;s.paused_day=null;s.last_reminder_at=null;return showSettings(env,s,d,{tg,deleteMsg,save})}return showSettings(env,s,d,{tg,deleteMsg,save})};
}
