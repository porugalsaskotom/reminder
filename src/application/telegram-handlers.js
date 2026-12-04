import {
  taskRecurrence, taskState
} from "../domain/recurrence.js";
import { clock, dayKey as key, parseUtcOffset } from "../utils/time.js";
import { getRecurrenceTypes } from "../domain/recurrence.js";
import {
  createTask, renameTask, changeMonthlyTaskDay, changeYearlyTaskDate,
  toggleTaskCompletion, removeTask, updateTaskDescription
} from "./task-use-cases.js";

export function createTelegramHandlers({ tg, deleteMsg, save, ui }) {
  const { screen, showHome, showSettings, showAll } = ui;
function intervalArg(x){let m=/^(\d{2}):(\d{2})$/.exec(x);if(!m)return null;let h=+m[1],n=+m[2],v=h*60+n;return h<=24&&n<60&&v>=1&&v<=1440&&(h<24||n===0)?v:null}
async function prompt(env,s,d,text,action){s.pending_action=action;let cancel=action==="editdescription"&&s.editing_task_id?"task:"+s.editing_task_id:"settings";await screen(env,s,text,{inline_keyboard:[[{text:"← отмена",callback_data:cancel}]]},{tg,deleteMsg,save});await save(env,s)}
const monthNames=["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
async function showYearMonths(env,s,d,title,taskId){const rows=[];for(let i=1;i<=12;i+=3)rows.push(monthNames.slice(i-1,i+2).map((name,index)=>({text:name,callback_data:"yearmonth:"+(i+index)})));rows.push([{text:"← отмена",callback_data:taskId?"task:"+taskId:"all"}]);await screen(env,s,title,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
async function showYearDays(env,s,d,title,taskId){const rows=[];const month=s.pending_year_month||s.pending_recurrence?.month;const maxDay=new Date(Date.UTC(2024,month,0)).getUTCDate();for(let i=1;i<=maxDay;i++){if(!rows.length||rows[rows.length-1].length===4)rows.push([]);rows[rows.length-1].push({text:String(i),callback_data:"yearday:"+i})}rows.push([{text:"← отмена",callback_data:taskId?"task:"+taskId:"all"}]);await screen(env,s,title,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
async function showTaskDetail(env,s,t,d,origin="all"){let st=taskState(t,s,d),r=taskRecurrence(t);let status=st==="done"?"✓ готово":st==="waiting"?"◷ ещё не наступила":"○ не готово";let title=(r.type==="monthly"?String(r.day)+": ":r.type==="yearly"?String(r.month)+"."+String(r.day)+": ":"")+t.text;let body=title+(t.description?"\n\n"+t.description:"")+"\n\n"+status;let rows=[];if(st!=="waiting")rows.push([{text:st==="done"?"↶ вернуть":"✓ готово",callback_data:(origin==="home"?"tasktogglehome:":"tasktoggleall:")+t.id}]);if(origin==="all"){rows.push([{text:"✏️ изменить название",callback_data:"taskeditname:"+t.id}],[{text:"📝 изменить описание",callback_data:"taskeditdescription:"+t.id}]);if(r.type==="monthly")rows.push([{text:"📅 изменить день месяца",callback_data:"taskeditday:"+t.id}]);if(r.type==="yearly")rows.push([{text:"📅 изменить дату",callback_data:"taskedityear:"+t.id}]);rows.push([{text:"🗑 удалить",callback_data:"taskdelete:"+t.id}],[{text:"← ко всем задачам",callback_data:"all"}]);}else{rows.push([{text:"← к текущим задачам",callback_data:"home"}]);}await screen(env,s,body,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
async function callback(env,s,c,d){try{await tg(env,"answerCallbackQuery",{callback_query_id:c.id})}catch(e){}let x=c.data||"";
if(x==="noop")return;
if(x==="home")return showHome(env,s,d,{tg,deleteMsg,save});
if(x==="settings"){if(["recurrence_day","recurrence_text","recurrence_description","recurrence_month","recurrence_year_day","edit_year_month","edit_year_day"].includes(s.pending_action)){s.pending_action=null;s.pending_recurrence=null;s.pending_task_text=null;s.pending_year_month=null;s.editing_task_id=null;}return showSettings(env,s,d,{tg,deleteMsg,save});}
if(x==="all"){if(["recurrence_day","recurrence_text","recurrence_description","recurrence_month","recurrence_year_day","edit_year_month","edit_year_day"].includes(s.pending_action)){s.pending_action=null;s.pending_recurrence=null;s.pending_task_text=null;s.pending_year_month=null;s.editing_task_id=null;}return showAll(env,s,d,{tg,deleteMsg,save});}
if(x.startsWith("homemonthtoggle:")){let t=s.tasks.find(t=>t.id===+x.slice(16));if(t&&taskRecurrence(t).type==="monthly"&&taskState(t,s,d)==="done")toggleTaskCompletion(s,t.id,d);return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("done:")){let t=s.tasks.find(t=>t.id===+x.slice(5));if(t)toggleTaskCompletion(s,t.id,d);s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("currenttask:")){let t=s.tasks.find(t=>t.id===+x.slice(12));if(!t)return showHome(env,s,d,{tg,deleteMsg,save});return showTaskDetail(env,s,t,d,"home")}
if(x.startsWith("tasktogglehome:")){let t=s.tasks.find(t=>t.id===+x.slice(15));if(t)toggleTaskCompletion(s,t.id,d);s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("tasktoggleall:")){let t=s.tasks.find(t=>t.id===+x.slice(14));if(!t)return showAll(env,s,d,{tg,deleteMsg,save});toggleTaskCompletion(s,t.id,d);return showTaskDetail(env,s,t,d,"all")}
if(x.startsWith("task:")){let t=s.tasks.find(t=>t.id===+x.slice(5));if(!t)return showAll(env,s,d,{tg,deleteMsg,save});if(["edit_year_month","edit_year_day","editdescription"].includes(s.pending_action)){s.pending_action=null;s.pending_year_month=null;s.editing_task_id=null;}return showTaskDetail(env,s,t,d)}
if(x.startsWith("taskeditdescription:")){let id=+x.slice(20),t=s.tasks.find(t=>t.id===id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});s.editing_task_id=id;s.pending_action="editdescription";return prompt(env,s,d,"напиши новое описание или отправь — чтобы удалить его","editdescription")}
if(x.startsWith("taskeditname:")){let id=+x.slice(13),t=s.tasks.find(t=>t.id===id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});s.editing_task_id=id;s.pending_action="editname";return prompt(env,s,d,"напиши новое название задачи","editname")}
if(x.startsWith("taskeditday:")){let id=+x.slice(12),t=s.tasks.find(t=>t.id===id);if(!t||taskRecurrence(t).type!=="monthly")return showAll(env,s,d,{tg,deleteMsg,save});s.editing_task_id=id;s.pending_action="editday";let rows=[];for(let i=1;i<=31;i++){if(!rows.length||rows[rows.length-1].length===4)rows.push([]);rows[rows.length-1].push({text:String(i),callback_data:"monthday:"+i})}rows.push([{text:"← отмена",callback_data:"task:"+id}]);await screen(env,s,"выбери новый день месяца",{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("taskedityear:")){let id=+x.slice(13),t=s.tasks.find(t=>t.id===id);if(!t||taskRecurrence(t).type!=="yearly")return showAll(env,s,d,{tg,deleteMsg,save});s.editing_task_id=id;s.pending_action="edit_year_month";return showYearMonths(env,s,d,"выбери новый месяц",id)}
if(x.startsWith("tasktoggle:")){toggleTaskCompletion(s,+x.slice(11),d);return showAll(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("taskdelete:")){let id=+x.slice(11),t=s.tasks.find(t=>t.id===id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});await screen(env,s,"удалить задачу «"+t.text+"»?",{inline_keyboard:[[{text:"да, удалить",callback_data:"taskdelconfirm:"+id}],[{text:"← отмена",callback_data:"task:"+id}]]},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("taskdelconfirm:")){let id=+x.slice(15);removeTask(s,id);return showAll(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("addtype:")){
  const type=x.slice(8);
  const definition=getRecurrenceTypes().find(item=>item.type===type);
  if(!definition?.ui?.creation)return showAll(env,s,d,{tg,deleteMsg,save});
  s.return_view="all";
  s.pending_recurrence={type};
  if(definition.ui.creation==="month_day_then_text"){
    s.pending_action="recurrence_month";
    return showYearMonths(env,s,d,"выбери месяц");
  }
  if(definition.ui.creation==="day_then_text"){
    s.pending_action="recurrence_day";
    const rows=[];
    for(let i=1;i<=31;i++){if(!rows.length||rows[rows.length-1].length===4)rows.push([]);rows[rows.length-1].push({text:String(i),callback_data:"monthday:"+i})}
    rows.push([{text:"← отмена",callback_data:"all"}]);
    await screen(env,s,"выбери день месяца",{inline_keyboard:rows},{tg,deleteMsg,save});
    return save(env,s);
  }
  s.pending_action="recurrence_text";
  return prompt(env,s,d,"напиши текст новой задачи","recurrence_text");
}
if(x==="add"){s.return_view="all";s.pending_recurrence={type:"daily"};return prompt(env,s,d,"напиши текст новой ежедневной задачи","recurrence_text")}
if(x==="addmonthly"){s.return_view="all";s.pending_recurrence={type:"monthly"};s.pending_action="recurrence_day";let rows=[];for(let i=1;i<=31;i++){if(!rows.length||rows[rows.length-1].length===4)rows.push([]);rows[rows.length-1].push({text:String(i),callback_data:"monthday:"+i})}rows.push([{text:"← отмена",callback_data:"all"}]);await screen(env,s,"выбери день месяца",{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("yearmonth:")){
  const month=+x.slice(10);
  if(month<1||month>12)return;
  if(s.pending_action==="edit_year_month"){
    s.pending_year_month=month;
    s.pending_action="edit_year_day";
    return showYearDays(env,s,d,"выбери новый день",s.editing_task_id);
  }
  if(s.pending_action==="recurrence_month"){
    s.pending_recurrence={...s.pending_recurrence,month};
    s.pending_action="recurrence_year_day";
    return showYearDays(env,s,d,"выбери день");
  }
}
if(x.startsWith("yearday:")){
  const day=+x.slice(8),month=s.pending_year_month||s.pending_recurrence?.month;
  if(day<1||day>31||!month)return;
  if(s.pending_action==="edit_year_day"){
    const t=changeYearlyTaskDate(s,s.editing_task_id,month,day);
    s.pending_year_month=null;s.pending_action=null;s.editing_task_id=null;
    if(!t)return showAll(env,s,d,{tg,deleteMsg,save});
    return showTaskDetail(env,s,t,d);
  }
  if(s.pending_action==="recurrence_year_day"){
    s.pending_recurrence={...s.pending_recurrence,day};
    s.pending_action="recurrence_text";
    return prompt(env,s,d,"теперь напиши текст новой задачи","recurrence_text");
  }
}
if(x.startsWith("monthday:")){let day=+x.slice(9);if(day<1||day>31)return;if(s.pending_action==="editday"){let t=changeMonthlyTaskDay(s,s.editing_task_id,day);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});s.pending_action=null;s.editing_task_id=null;return showTaskDetail(env,s,t,d)}
if(s.pending_action==="recurrence_day"){s.pending_recurrence={...s.pending_recurrence,day};s.pending_action="recurrence_text";return prompt(env,s,d,"теперь напиши текст новой задачи","recurrence_text")}}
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
if(s.pending_action==="recurrence_text"){if(text.length>180)return prompt(env,s,d,"задача слишком длинная, попробуй короче","recurrence_text");s.pending_task_text=text;s.pending_action="recurrence_description";return prompt(env,s,d,"напиши описание задачи или отправь — чтобы пропустить","recurrence_description")}
if(s.pending_action==="recurrence_description"){let description=["—","-","пропустить"].includes(text.toLowerCase())?"":text;if(description.length>1000)return prompt(env,s,d,"описание слишком длинное, попробуй короче","recurrence_description");createTask(s,{text:s.pending_task_text,description,recurrence:s.pending_recurrence||{type:"daily"}});s.pending_task_text=null;s.pending_recurrence=null;s.pending_action=null;return showAll(env,s,d,{tg,deleteMsg,save})}
if(s.pending_action==="settimezone"){if(parseUtcOffset(text)===null)return prompt(env,s,d,"неверный формат. используй +чч:мм или -чч:мм (от -12:00 до +14:00)","settimezone");s.utc_offset=text}
else if(s.pending_action==="setinterval"){let v=intervalArg(text);if(!v)return prompt(env,s,d,"формат интервала: чч:мм","setinterval");s.interval=v}
else if(s.pending_action==="sethours"){let a=/^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(text);if(!a||clock(a[1])===null||clock(a[2])===null)return prompt(env,s,d,"формат времени: чч:мм-чч:мм","sethours");s.start=a[1];s.end=a[2]}
else if(s.pending_action==="setreset"){if(clock(text)===null)return prompt(env,s,d,"неверный формат. используй чч:мм","setreset");s.reset_at=text;s.current_day=key(d,s.reset_at,s.utc_offset)}
s.pending_action=null;let back=s.return_view==="all"?showAll:showSettings;s.return_view=null;return back(env,s,d,{tg,deleteMsg,save})}

  return { callback, message };
}
