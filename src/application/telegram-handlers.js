import { taskState } from "../domain/recurrence.js";
import { clock, dayKey as key, parseUtcOffset } from "../utils/time.js";
import { getRecurrenceTypes, nextMonthlyStartDate, nextYearlyStartDate } from "../domain/recurrence.js";
import {
  createTask, renameTask, toggleTaskCompletion, removeTask, updateTaskDescription
} from "./task-use-cases.js";

export function createTelegramHandlers({ tg, deleteMsg, save, ui }) {
  const { screen, showHome, showSettings, showAll } = ui;
function intervalArg(x){let m=/^(\d{2}):(\d{2})$/.exec(x);if(!m)return null;let h=+m[1],n=+m[2],v=h*60+n;return h<=24&&n<60&&v>=1&&v<=1440&&(h<24||n===0)?v:null}
async function prompt(env,s,d,text,action){s.pending_action=action;let cancel=action==="editdescription"&&s.editing_task_id?"task:"+s.editing_task_id:action.startsWith("recurrence_")?"all":"settings";await screen(env,s,text,{inline_keyboard:[[{text:"← отмена",callback_data:cancel}]]},{tg,deleteMsg,save});await save(env,s)}

async function showTaskDetail(env,s,t,d,origin="all"){let st=taskState(t,s,d);let title=ui.formatTaskLabel(t,s,d);let body=title+(t.description?"\n\n"+t.description:"");let rows=[];if(origin==="all"){rows.push([{text:"✏️ название",callback_data:"taskeditname:"+t.id},{text:"✏️ описание",callback_data:"taskeditdescription:"+t.id}]);let actions=[];if(st!=="waiting")actions.push({text:st==="done"?"↶":"✓",callback_data:(origin==="home"?"tasktogglehome:":"tasktoggleall:")+t.id});actions.push({text:"🗑",callback_data:"taskdelete:"+t.id});rows.push(actions,[{text:"← ко всем задачам",callback_data:"all"}]);}else{if(st!=="waiting")rows.push([{text:st==="done"?"↶":"✓",callback_data:"tasktogglehome:"+t.id}]);rows.push([{text:"← к текущим задачам",callback_data:"home"}]);}await screen(env,s,body,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
async function callback(env,s,c,d){try{await tg(env,"answerCallbackQuery",{callback_query_id:c.id})}catch(e){}let x=c.data||"";
if(x==="noop")return;
if(x==="home")return showHome(env,s,d,{tg,deleteMsg,save});
if(x==="settings"){if(["recurrence_start_date","recurrence_month_day","recurrence_year_date","recurrence_unit","recurrence_value","recurrence_text","recurrence_description"].includes(s.pending_action)){s.pending_action=null;s.pending_recurrence=null;s.pending_task_text=null;s.pending_year_month=null;s.editing_task_id=null;}return showSettings(env,s,d,{tg,deleteMsg,save});}
if(x==="all"){if(["recurrence_start_date","recurrence_month_day","recurrence_year_date","recurrence_unit","recurrence_value","recurrence_text","recurrence_description"].includes(s.pending_action)){s.pending_action=null;s.pending_recurrence=null;s.pending_task_text=null;}return showAll(env,s,d,{tg,deleteMsg,save});}
if(x.startsWith("done:")){let t=s.tasks.find(t=>t.id===+x.slice(5));if(t)toggleTaskCompletion(s,t.id,d);s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("currenttask:")){let t=s.tasks.find(t=>t.id===+x.slice(12));if(!t)return showHome(env,s,d,{tg,deleteMsg,save});return showTaskDetail(env,s,t,d,"home")}
if(x.startsWith("tasktogglehome:")){let t=s.tasks.find(t=>t.id===+x.slice(15));if(t)toggleTaskCompletion(s,t.id,d);s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("tasktoggleall:")){let t=s.tasks.find(t=>t.id===+x.slice(14));if(!t)return showAll(env,s,d,{tg,deleteMsg,save});toggleTaskCompletion(s,t.id,d);return showTaskDetail(env,s,t,d,"all")}
if(x.startsWith("task:")){let t=s.tasks.find(t=>t.id===+x.slice(5));if(!t)return showAll(env,s,d,{tg,deleteMsg,save});if(["recurrence_start_date","recurrence_month_day","recurrence_year_date","recurrence_unit","recurrence_value","recurrence_text","recurrence_description","editdescription"].includes(s.pending_action)){s.pending_action=null;s.pending_year_month=null;s.editing_task_id=null;}return showTaskDetail(env,s,t,d)}
if(x.startsWith("taskeditdescription:")){let id=+x.slice(20),t=s.tasks.find(t=>t.id===id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});s.editing_task_id=id;s.pending_action="editdescription";return prompt(env,s,d,"напиши новое описание или отправь — чтобы удалить его","editdescription")}
if(x.startsWith("taskeditname:")){let id=+x.slice(13),t=s.tasks.find(t=>t.id===id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});s.editing_task_id=id;s.pending_action="editname";return prompt(env,s,d,"напиши новое название задачи","editname")}
if(x.startsWith("tasktoggle:")){toggleTaskCompletion(s,+x.slice(11),d);return showAll(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("taskdelete:")){let id=+x.slice(11),t=s.tasks.find(t=>t.id===id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});await screen(env,s,"удалить задачу «"+t.text+"»?",{inline_keyboard:[[{text:"да, удалить",callback_data:"taskdelconfirm:"+id}],[{text:"← отмена",callback_data:"task:"+id}]]},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("taskdelconfirm:")){let id=+x.slice(15);removeTask(s,id);return showAll(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("addtype:")){
  const type=x.slice(8);
  const definition=getRecurrenceTypes().find(item=>item.category===type);
  if(!definition?.ui?.creation)return showAll(env,s,d,{tg,deleteMsg,save});
  s.return_view="all";
  s.pending_recurrence={type:"periodic",category:type};
  if(type==="daily"){
    s.pending_recurrence={...s.pending_recurrence,start_date:key(d,s.reset_at,s.utc_offset),unit:"day",value:1};
    s.pending_action="recurrence_text";
    return prompt(env,s,d,"напиши название задачи","recurrence_text");
  }
  if(type==="monthly"){
    s.pending_action="recurrence_month_day";
    return prompt(env,s,d,"какого числа месяца должна повторяться задача? (1-31)","recurrence_month_day");
  }
  if(type==="yearly"){
    s.pending_action="recurrence_year_date";
    return prompt(env,s,d,"напиши дату в формате дд.мм (например, 20.11)","recurrence_year_date");
  }
  s.pending_action="recurrence_start_date";
  return prompt(env,s,d,"выбери дату начала в формате дд.мм.гггг","recurrence_start_date");
}
if(x.startsWith("periodunit:")){
  const unit=x.slice(11);
  if(!["day","week","month","year"].includes(unit)||s.pending_action!=="recurrence_unit")return;
  s.pending_recurrence={...s.pending_recurrence,unit};
  s.pending_action="recurrence_value";
  return prompt(env,s,d,"сколько "+({day:"дней",week:"недель",month:"месяцев",year:"лет"}[unit])+"? напиши целое число","recurrence_value");
}
if(x==="remove"){s.return_view="all";s.pending_action="remove";let rows=s.tasks.map(t=>[{text:t.text,callback_data:"del:"+t.id}]);rows.push([{text:"← настройки",callback_data:"settings"}]);await screen(env,s,"выбери задачу для удаления",{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("del:")){removeTask(s,+x.slice(4));s.pending_action=null;return showAll(env,s,d,{tg,deleteMsg,save})}
if(x==="setinterval"){s.return_view="settings";return prompt(env,s,d,"напиши интервал в формате чч:мм","setinterval")}
if(x==="sethours"){s.return_view="settings";return prompt(env,s,d,"напиши время уведомлений в формате чч:мм-чч:мм","sethours")}
if(x==="setreset"){s.return_view="settings";return prompt(env,s,d,"напиши время начала периода в формате чч:мм","setreset")}
if(x==="settimezone"){s.return_view="settings";return prompt(env,s,d,"напиши смещение utc в формате +чч:мм или -чч:мм","settimezone")}
if(x==="pause")s.enabled=false;if(x==="resume")s.enabled=true;return showSettings(env,s,d,{tg,deleteMsg,save})}
async function message(env,s,m,d){await deleteMsg(env,m.message_id);let text=(m.text||"").trim();if(!text)return;let command=text.split(/\s+/)[0].split("@")[0].toLowerCase();if(command==="/current_tasks")return showHome(env,s,d,{tg,deleteMsg,save});if(command==="/settings")return showSettings(env,s,d,{tg,deleteMsg,save});if(command==="/all_tasks")return showAll(env,s,d,{tg,deleteMsg,save});if(command==="/start"||command==="/home")return showHome(env,s,d,{tg,deleteMsg,save});
if(s.pending_action==="editname"){if(text.length>180)return prompt(env,s,d,"название слишком длинное, попробуй короче","editname");let t=s.tasks.find(t=>t.id===s.editing_task_id);if(!t){s.pending_action=null;s.editing_task_id=null;return showAll(env,s,d,{tg,deleteMsg,save})}renameTask(s,s.editing_task_id,text);s.pending_action=null;s.editing_task_id=null;return showTaskDetail(env,s,t,d)}
if(s.pending_action==="editdescription"){let description=["—","-","пропустить"].includes(text.toLowerCase())?"":text;if(description.length>1000)return prompt(env,s,d,"описание слишком длинное, попробуй короче","editdescription");let t=updateTaskDescription(s,s.editing_task_id,description);s.pending_action=null;s.editing_task_id=null;if(!t)return showAll(env,s,d,{tg,deleteMsg,save});return showTaskDetail(env,s,t,d,"all")}
if(s.pending_action==="recurrence_month_day"){
  if(!/^\d{1,2}$/.test(text)||Number(text)<1||Number(text)>31)
    return prompt(env,s,d,"введи число от 1 до 31","recurrence_month_day");
  const schedule=nextMonthlyStartDate(Number(text),key(d,s.reset_at,s.utc_offset));
  if(!schedule)return prompt(env,s,d,"не удалось определить дату. попробуй ещё раз","recurrence_month_day");
  s.pending_recurrence={...s.pending_recurrence,...schedule,unit:"month",value:1};
  s.pending_action="recurrence_text";
  return prompt(env,s,d,"напиши название задачи","recurrence_text");
}
if(s.pending_action==="recurrence_year_date"){
  const match=/^(\d{1,2})[.\/-](\d{1,2})$/.exec(text);
  if(!match||Number(match[1])<1||Number(match[1])>31||Number(match[2])<1||Number(match[2])>12)
    return prompt(env,s,d,"неверная дата. используй формат дд.мм, например 20.11","recurrence_year_date");
  const schedule=nextYearlyStartDate(Number(match[2]),Number(match[1]),key(d,s.reset_at,s.utc_offset));
  if(!schedule)return prompt(env,s,d,"не удалось определить дату. попробуй ещё раз","recurrence_year_date");
  s.pending_recurrence={...s.pending_recurrence,...schedule,unit:"year",value:1};
  s.pending_action="recurrence_text";
  return prompt(env,s,d,"напиши название задачи","recurrence_text");
}
if(s.pending_action==="recurrence_start_date"){
  const match=/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/.exec(text);
  if(!match)return prompt(env,s,d,"неверная дата. используй формат дд.мм.гггг","recurrence_start_date");
  const day=Number(match[1]),month=Number(match[2]),year=Number(match[3]);
  const parsed=new Date(Date.UTC(year,month-1,day));
  if(year<1970||year>9999||parsed.getUTCFullYear()!==year||parsed.getUTCMonth()!==month-1||parsed.getUTCDate()!==day)
    return prompt(env,s,d,"такой даты не существует. попробуй ещё раз","recurrence_start_date");
  s.pending_recurrence={...s.pending_recurrence,start_date:year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0")};
  const category=getRecurrenceTypes().find(item=>item.category===s.pending_recurrence.category);
  if(category?.ui?.creation==="fixed"){
    s.pending_recurrence={...s.pending_recurrence,unit:category.ui.unit,value:category.ui.value};
    s.pending_action="recurrence_text";
    return prompt(env,s,d,"напиши название задачи","recurrence_text");
  }
  s.pending_action="recurrence_unit";
  await screen(env,s,"как часто повторять задачу?",{inline_keyboard:[
    [{text:"дни",callback_data:"periodunit:day"},{text:"недели",callback_data:"periodunit:week"}],
    [{text:"месяцы",callback_data:"periodunit:month"},{text:"годы",callback_data:"periodunit:year"}],
    [{text:"← отмена",callback_data:"all"}]
  ]},{tg,deleteMsg,save});
  return save(env,s);
}
if(s.pending_action==="recurrence_value"){
  const value=Number(text);
  if(!/^\d+$/.test(text)||!Number.isSafeInteger(value)||value<1||value>100000)
    return prompt(env,s,d,"введи целое число от 1 до 100000","recurrence_value");
  s.pending_recurrence={...s.pending_recurrence,value};
  s.pending_action="recurrence_text";
  return prompt(env,s,d,"напиши название задачи","recurrence_text");
}
if(s.pending_action==="recurrence_text"){
  if(text.length>180)return prompt(env,s,d,"название слишком длинное, попробуй короче","recurrence_text");
  s.pending_task_text=text;
  s.pending_action="recurrence_description";
  return prompt(env,s,d,"напиши описание задачи. оно обязательно","recurrence_description");
}
if(s.pending_action==="recurrence_description"){
  if(!text||["—","-","пропустить"].includes(text.toLowerCase()))
    return prompt(env,s,d,"описание обязательно. напиши описание задачи","recurrence_description");
  if(text.length>1000)return prompt(env,s,d,"описание слишком длинное, попробуй короче","recurrence_description");
  const task=createTask(s,{text:s.pending_task_text,description:text,recurrence:s.pending_recurrence});
  s.pending_task_text=null;s.pending_recurrence=null;s.pending_action=null;
  if(!task)return showAll(env,s,d,{tg,deleteMsg,save});
  return showAll(env,s,d,{tg,deleteMsg,save});
}
if(s.pending_action==="settimezone"){if(parseUtcOffset(text)===null)return prompt(env,s,d,"неверный формат. используй +чч:мм или -чч:мм (от -12:00 до +14:00)","settimezone");s.utc_offset=text}
else if(s.pending_action==="setinterval"){let v=intervalArg(text);if(!v)return prompt(env,s,d,"формат интервала: чч:мм","setinterval");s.interval=v}
else if(s.pending_action==="sethours"){let a=/^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(text);if(!a||clock(a[1])===null||clock(a[2])===null)return prompt(env,s,d,"формат времени: чч:мм-чч:мм","sethours");s.start=a[1];s.end=a[2]}
else if(s.pending_action==="setreset"){if(clock(text)===null)return prompt(env,s,d,"неверный формат. используй чч:мм","setreset");s.reset_at=text;s.current_day=key(d,s.reset_at,s.utc_offset)}
s.pending_action=null;let back=s.return_view==="all"?showAll:showSettings;s.return_view=null;return back(env,s,d,{tg,deleteMsg,save})}

  return { callback, message };
}
