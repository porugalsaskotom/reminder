import { taskState, getTaskTypes, nextMonthlyStartDate, nextYearlyStartDate } from "../domain/recurrence.js";
import { clock, dayKey as key, parseUtcOffset } from "../utils/time.js";
import {
  createTask, renameTask, toggleTaskCompletion, removeTask, updateTaskDescription
} from "./task-use-cases.js";

export function createTelegramHandlers({ tg, deleteMsg, save, ui }) {
  const { screen, showHome, showSettings, showAll, showTaskCategory } = ui;
const showCategory = (env,s,d,category=s.current_task_category) => showTaskCategory(env,s,d,category,{tg,deleteMsg,save});
function intervalArg(x){let m=/^(\d{2}):(\d{2})$/.exec(x);if(!m)return null;let h=+m[1],n=+m[2],v=h*60+n;return h<=24&&n<60&&v>=1&&v<=1440&&(h<24||n===0)?v:null}
async function prompt(env,s,d,text,action){s.pending_action=action;let cancel=action==="editdescription"&&s.editing_task_id?"task:"+s.editing_task_id:action.startsWith("recurrence_")?"category:"+((s.pending_task_type==="once")?"once":(s.pending_recurrence?.category||s.current_task_category||"daily")):"settings";await screen(env,s,text,{inline_keyboard:[[{text:"←",callback_data:cancel}]]},{tg,deleteMsg,save});await save(env,s)}
async function dateChoices(env,s,d,title,values,prefix,columns=3){
  const rows=[];
  for(let i=0;i<values.length;i+=columns) rows.push(values.slice(i,i+columns).map(item=>({text:String(item.label),callback_data:prefix+item.value})));
  rows.push([{text:"←",callback_data:"category:"+(s.pending_recurrence?.category||s.current_task_category||"daily")}]);
  s.pending_action=prefix.startsWith("rmonth")?"recurrence_month_day":prefix.startsWith("ryear")?"recurrence_year_date":"recurrence_start_date";
  await screen(env,s,title,{inline_keyboard:rows},{tg,deleteMsg,save});
  return save(env,s);
}
function monthDays(year,month){return new Date(Date.UTC(year,month,0)).getUTCDate()}
const MONTHS=["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
async function chooseDateUnit(env,s,d,kind){
  const effective=key(d,s.reset_at,s.utc_offset);
  const [year,month]=effective.split("-").map(Number);
  if(kind==="monthly") return dateChoices(env,s,d,"выбери число месяца",Array.from({length:31},(_,i)=>({label:i+1,value:i+1})),"rmonthday:",7);
  if(kind==="yearly") return dateChoices(env,s,d,"выбери месяц",MONTHS.map((label,i)=>({label,value:i+1})),"ryearmonth:",3);
  return dateChoices(env,s,d,"выбери год",Array.from({length:12},(_,i)=>({label:year+i,value:year+i})),"rdateyear:",3);
}
async function showTaskDetail(env,s,t,d,origin="all"){let st=taskState(t,s,d);let title=ui.formatTaskLabel(t,s,d);let body=title+(t.description?"\n\n"+t.description:"");let rows=[];if(origin==="all"){rows.push([{text:"✏️ название",callback_data:"taskeditname:"+t.id},{text:"✏️ описание",callback_data:"taskeditdescription:"+t.id}]);let actions=[];if(st!=="waiting")actions.push({text:st==="done"?"↶":"✓",callback_data:(origin==="home"?"tasktogglehome:":"tasktoggleall:")+t.id});actions.push({text:"🗑",callback_data:"taskdelete:"+t.id});rows.push(actions,[{text:"←",callback_data:"category:"+(s.return_category||s.current_task_category||"daily")}]);}else{if(st!=="waiting")rows.push([{text:st==="done"?"↶":"✓",callback_data:"tasktogglehome:"+t.id},{text:"🗑 удалить",callback_data:"taskdeletehome:"+t.id}]);else rows.push([{text:"🗑 удалить",callback_data:"taskdeletehome:"+t.id}]);rows.push([{text:"←",callback_data:"home"}]);}await screen(env,s,body,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
async function finishNewTask(env,s,description,d){
  const category=s.return_category||s.current_task_category||(s.pending_task_type==="once"?"once":s.pending_recurrence?.category);
  createTask(s,{text:s.pending_task_text,description,recurrence:s.pending_recurrence,type:s.pending_task_type||"periodic"},d);
  s.pending_task_text=null;s.pending_recurrence=null;s.pending_task_type=null;s.pending_action=null;s.return_view=null;
  return showCategory(env,s,category);
}
async function callback(env,s,c,d){try{await tg(env,"answerCallbackQuery",{callback_query_id:c.id})}catch(e){}let x=c.data||"";
if(x==="noop")return;
if(x==="recurrence_description_empty"){
  if(s.pending_action!=="recurrence_description")return;
  return finishNewTask(env,s,"",d);
}
if(x==="home")return showHome(env,s,d,{tg,deleteMsg,save});
if(x==="pause"){return screen(env,s,"на сколько приостановить уведомления?",{inline_keyboard:[[{text:"до конца дня",callback_data:"pause_until_tomorrow"}],[{text:"бессрочно",callback_data:"pause_forever"}],[{text:"←",callback_data:"settings"}]]},{tg,deleteMsg,save})}
if(x==="pause_until_tomorrow"){s.enabled=true;s.paused_day=key(d,s.reset_at,s.utc_offset);s.last_reminder_at=null;return showSettings(env,s,d,{tg,deleteMsg,save})}
if(x==="pause_forever"){s.enabled=false;s.paused_day=null;s.last_reminder_at=null;return showSettings(env,s,d,{tg,deleteMsg,save})}
if(x==="settings"){if(["recurrence_start_date","recurrence_month_day","recurrence_year_date","recurrence_date_year","recurrence_date_month","recurrence_date_day","recurrence_unit","recurrence_value","recurrence_text","recurrence_description"].includes(s.pending_action)){s.pending_action=null;s.pending_recurrence=null;s.pending_task_type=null;s.pending_task_text=null;s.pending_year_month=null;s.pending_date_year=null;s.pending_date_month=null;s.editing_task_id=null;}return showSettings(env,s,d,{tg,deleteMsg,save});}
if(x.startsWith("category:")){const category=x.slice(9);if(!getTaskTypes().some(item=>item.category===category))return showHome(env,s,d,{tg,deleteMsg,save});s.current_task_category=category;if(["recurrence_start_date","recurrence_month_day","recurrence_year_date","recurrence_unit","recurrence_value","recurrence_text","recurrence_description"].includes(s.pending_action)){s.pending_action=null;s.pending_recurrence=null;s.pending_task_type=null;s.pending_task_text=null;s.pending_date_year=null;s.pending_date_month=null;}return showCategory(env,s,d,category);}
if(x==="all"){return showHome(env,s,d,{tg,deleteMsg,save});}
if(x.startsWith("done:")){let t=s.tasks.find(t=>t.id===+x.slice(5));if(t)toggleTaskCompletion(s,t.id,d);s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("currenttask:")){let t=s.tasks.find(t=>t.id===+x.slice(12));if(!t)return showHome(env,s,d,{tg,deleteMsg,save});return showTaskDetail(env,s,t,d,"home")}
if(x.startsWith("tasktogglehome:")){let t=s.tasks.find(t=>t.id===+x.slice(15));if(t)toggleTaskCompletion(s,t.id,d);s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("tasktoggleall:")){let t=s.tasks.find(t=>t.id===+x.slice(14));if(!t)return showCategory(env,s,d);toggleTaskCompletion(s,t.id,d);return showTaskDetail(env,s,t,d,"all")}
if(x.startsWith("task:")){let t=s.tasks.find(t=>t.id===+x.slice(5));if(!t)return showCategory(env,s,d);if(["recurrence_start_date","recurrence_month_day","recurrence_year_date","recurrence_unit","recurrence_value","recurrence_text","recurrence_description","editdescription"].includes(s.pending_action)){s.pending_action=null;s.pending_year_month=null;s.pending_date_year=null;s.pending_date_month=null;s.editing_task_id=null;}return showTaskDetail(env,s,t,d)}
if(x.startsWith("taskeditdescription:")){let id=+x.slice(20),t=s.tasks.find(t=>t.id===id);if(!t)return showCategory(env,s,d);s.editing_task_id=id;s.pending_action="editdescription";return prompt(env,s,d,"напиши новое описание или отправь — чтобы удалить его","editdescription")}
if(x.startsWith("taskeditname:")){let id=+x.slice(13),t=s.tasks.find(t=>t.id===id);if(!t)return showCategory(env,s,d);s.editing_task_id=id;s.pending_action="editname";return prompt(env,s,d,"напиши новое название задачи","editname")}
if(x.startsWith("tasktoggle:")){toggleTaskCompletion(s,+x.slice(11),d);return showCategory(env,s,d)}
if(x.startsWith("taskdeletehome:")||x.startsWith("taskdelete:")){let fromHome=x.startsWith("taskdeletehome:"),id=+x.slice(fromHome?15:11),t=s.tasks.find(t=>t.id===id);if(!t)return fromHome?showHome(env,s,d,{tg,deleteMsg,save}):showCategory(env,s,d);await screen(env,s,"точно удалить задачу «"+t.text+"»?\n\nона будет удалена без возможности восстановления",{inline_keyboard:[[{text:"да, точно удалить",callback_data:(fromHome?"taskdelconfirmhome:":"taskdelconfirm:")+id}],[{text:"←",callback_data:fromHome?"home":"category:"+(s.current_task_category||"once")}]]},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("taskdelconfirmhome:")){let id=+x.slice(19);removeTask(s,id);return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("taskdelconfirm:")){let id=+x.slice(15);removeTask(s,id);return showCategory(env,s,d)}
if(x.startsWith("addtype:")){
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
    return prompt(env,s,d,"напиши название задачи","recurrence_text");
  }
  s.pending_task_type = "periodic";
  s.pending_recurrence={type:"periodic",category:type};
  if(type==="daily"){
    s.pending_recurrence={...s.pending_recurrence,start_date:key(d,s.reset_at,s.utc_offset),unit:"day",value:1};
    s.pending_action="recurrence_text";
    return prompt(env,s,d,"напиши название задачи","recurrence_text");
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
  return prompt(env,s,d,"напиши название задачи","recurrence_text");
}
if(x.startsWith("ryearmonth:")){
  if(s.pending_action!=="recurrence_year_date")return;
  const month=Number(x.slice(11));
  if(month<1||month>12)return;
  s.pending_date_month=month;
  return dateChoices(env,s,d,"выбери день месяца",Array.from({length:monthDays(2000,month)},(_,i)=>({label:i+1,value:i+1})),"ryearday:",7);
}
if(x.startsWith("ryearday:")){
  if(s.pending_action!=="recurrence_year_date")return;
  const day=Number(x.slice(9)),month=s.pending_date_month;
  const schedule=nextYearlyStartDate(month,day,key(d,s.reset_at,s.utc_offset));
  if(!schedule)return showCategory(env,s,d,s.return_category||s.current_task_category);
  s.pending_recurrence={...s.pending_recurrence,...schedule,unit:"year",value:1};
  s.pending_date_month=null;s.pending_action="recurrence_text";
  return prompt(env,s,d,"напиши название задачи","recurrence_text");
}
if(x.startsWith("rdateyear:")){
  if(s.pending_action!=="recurrence_start_date")return;
  const year=Number(x.slice(10));
  const currentYear=Number(key(d,s.reset_at,s.utc_offset).slice(0,4));
  if(year<currentYear||year>currentYear+11)return;
  s.pending_date_year=year;
  return dateChoices(env,s,d,"выбери месяц",MONTHS.map((label,i)=>({label,value:i+1})),"rdatemonth:",3);
}
if(x.startsWith("rdatemonth:")){
  if(s.pending_action!=="recurrence_start_date"||!s.pending_date_year)return;
  const month=Number(x.slice(11));
  if(month<1||month>12)return;
  s.pending_date_month=month;
  return dateChoices(env,s,d,"выбери день",Array.from({length:monthDays(s.pending_date_year,month)},(_,i)=>({label:i+1,value:i+1})),"rdateday:",7);
}
if(x.startsWith("rdateday:")){
  if(s.pending_action!=="recurrence_start_date"||!s.pending_date_year||!s.pending_date_month)return;
  const day=Number(x.slice(9)),year=s.pending_date_year,month=s.pending_date_month;
  if(day<1||day>monthDays(year,month))return;
  s.pending_recurrence={...s.pending_recurrence,start_date:year+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0")};
  s.pending_date_year=null;s.pending_date_month=null;s.pending_action="recurrence_unit";
  await screen(env,s,"как часто повторять задачу?",{inline_keyboard:[
    [{text:"дни",callback_data:"periodunit:day"},{text:"недели",callback_data:"periodunit:week"}],
    [{text:"месяцы",callback_data:"periodunit:month"},{text:"годы",callback_data:"periodunit:year"}],
    [{text:"←",callback_data:"category:"+(s.return_category||s.current_task_category||"daily")}]
  ]},{tg,deleteMsg,save});
  return save(env,s);
}
if(x.startsWith("periodunit:")){
  const unit=x.slice(11);
  if(!["day","week","month","year"].includes(unit)||s.pending_action!=="recurrence_unit")return;
  s.pending_recurrence={...s.pending_recurrence,unit};
  s.pending_action="recurrence_value";
  return prompt(env,s,d,"сколько "+({day:"дней",week:"недель",month:"месяцев",year:"лет"}[unit])+"? напиши целое число","recurrence_value");
}
if(x==="remove"){s.return_view="category";s.pending_action="remove";let rows=s.tasks.map(t=>[{text:t.text,callback_data:"del:"+t.id}]);rows.push([{text:"←",callback_data:"settings"}]);await screen(env,s,"выбери задачу для удаления",{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("del:")){removeTask(s,+x.slice(4));s.pending_action=null;return showCategory(env,s,d)}
if(x==="setinterval"){s.return_view="settings";return prompt(env,s,d,"напиши интервал в формате чч:мм","setinterval")}
if(x==="sethours"){s.return_view="settings";return prompt(env,s,d,"напиши время уведомлений в формате чч:мм-чч:мм","sethours")}
if(x==="setreset"){s.return_view="settings";return prompt(env,s,d,"напиши время начала периода в формате чч:мм","setreset")}
if(x==="settimezone"){s.return_view="settings";return prompt(env,s,d,"напиши смещение utc в формате +чч:мм или -чч:мм","settimezone")}
if(x==="resume"){s.enabled=true;s.paused_day=null;s.last_reminder_at=null;return showSettings(env,s,d,{tg,deleteMsg,save})}return showSettings(env,s,d,{tg,deleteMsg,save})}
async function message(env,s,m,d){await deleteMsg(env,m.message_id);let text=(m.text||"").trim();if(!text)return;let command=text.split(/\s+/)[0].split("@")[0].toLowerCase();if(command==="/current_tasks")return showHome(env,s,d,{tg,deleteMsg,save});if(command==="/settings")return showSettings(env,s,d,{tg,deleteMsg,save});if(command==="/one_off_tasks")return showCategory(env,s,d,"once");
if(command==="/daily_tasks")return showCategory(env,s,d,"daily");
if(command==="/monthly_tasks")return showCategory(env,s,d,"monthly");
if(command==="/yearly_tasks")return showCategory(env,s,d,"yearly");
if(command==="/irregular_tasks")return showCategory(env,s,d,"irregular");if(command==="/start"||command==="/home")return showHome(env,s,d,{tg,deleteMsg,save});
if(s.pending_action==="editname"){if(text.length>180)return prompt(env,s,d,"название слишком длинное, попробуй короче","editname");let t=s.tasks.find(t=>t.id===s.editing_task_id);if(!t){s.pending_action=null;s.editing_task_id=null;return showCategory(env,s,d)}renameTask(s,s.editing_task_id,text);s.pending_action=null;s.editing_task_id=null;return showTaskDetail(env,s,t,d)}
if(s.pending_action==="editdescription"){let description=["—","-","пропустить"].includes(text.toLowerCase())?"":text;if(description.length>1000)return prompt(env,s,d,"описание слишком длинное, попробуй короче","editdescription");let t=updateTaskDescription(s,s.editing_task_id,description);s.pending_action=null;s.editing_task_id=null;if(!t)return showCategory(env,s,d);return showTaskDetail(env,s,t,d,"all")}
if(["recurrence_start_date","recurrence_month_day","recurrence_year_date"].includes(s.pending_action))return save(env,s);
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
  await screen(env,s,"напиши описание задачи",{inline_keyboard:[
    [{text:"🚫",callback_data:"recurrence_description_empty"}],
    [{text:"←",callback_data:"category:"+(s.return_category||s.current_task_category||"daily")}]
  ]},{tg,deleteMsg,save});
  return save(env,s);
}
if(s.pending_action==="recurrence_description"){
  if(text.length>1000)return prompt(env,s,d,"описание слишком длинное, попробуй короче","recurrence_description");
  return finishNewTask(env,s,text,d);
}
if(s.pending_action==="settimezone"){if(parseUtcOffset(text)===null)return prompt(env,s,d,"неверный формат. используй +чч:мм или -чч:мм (от -12:00 до +14:00)","settimezone");s.utc_offset=text}
else if(s.pending_action==="setinterval"){let v=intervalArg(text);if(!v)return prompt(env,s,d,"формат интервала: чч:мм","setinterval");s.interval=v}
else if(s.pending_action==="sethours"){let a=/^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(text);if(!a||clock(a[1])===null||clock(a[2])===null)return prompt(env,s,d,"формат времени: чч:мм-чч:мм","sethours");s.start=a[1];s.end=a[2]}
else if(s.pending_action==="setreset"){if(clock(text)===null)return prompt(env,s,d,"неверный формат. используй чч:мм","setreset");s.reset_at=text;s.current_day=key(d,s.reset_at,s.utc_offset)}
s.pending_action=null;let back=s.return_view==="category"?showCategory:showSettings;s.return_view=null;return back(env,s,d,s.return_category||s.current_task_category)}

  return { callback, message };
}
