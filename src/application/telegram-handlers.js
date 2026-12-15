import { taskState, getTaskTypes, nextMonthlyStartDate, nextYearlyStartDate } from "../domain/recurrence.js";
import { clock, dayKey as key, parseUtcOffset } from "../utils/time.js";
import {
  createTask, renameTask, toggleTaskCompletion, removeTask, updateTaskDescription
} from "./task-use-cases.js";
import { COPY } from "../presentation/copy.js";
import { createCallbackHandler } from "./telegram-callback-handler.js";
import { createMessageHandler } from "./telegram-message-handler.js";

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
function intervalArg(x){let m=/^(\d{2}):(\d{2})$/.exec(x);if(!m)return null;let h=+m[1],n=+m[2],v=h*60+n;return h<=24&&n<60&&v>=1&&v<=1440&&(h<24||n===0)?v:null}
async function prompt(env,s,d,text,action){s.pending_action=action;let cancel=(action==="editdescription"||action==="editname")&&s.editing_task_id?"task:"+s.editing_task_id:action.startsWith("recurrence_")?"category:"+((s.pending_task_type==="once")?"once":(s.pending_recurrence?.category||s.current_task_category||"daily")):"settings";await screen(env,s,text,{inline_keyboard:[[{text:COPY.buttons.back,callback_data:cancel}]]},{tg,deleteMsg,save});await save(env,s)}
async function dateChoices(env,s,d,title,values,prefix,columns=3){
  const rows=[];
  for(let i=0;i<values.length;i+=columns) rows.push(values.slice(i,i+columns).map(item=>({text:String(item.label),callback_data:prefix+item.value})));
  rows.push([{text:COPY.buttons.back,callback_data:"category:"+(s.pending_recurrence?.category||s.current_task_category||"daily")}]);
  s.pending_action=prefix.startsWith("rmonth")?"recurrence_month_day":prefix.startsWith("ryear")?"recurrence_year_date":"recurrence_start_date";
  await screen(env,s,title,{inline_keyboard:rows},{tg,deleteMsg,save});
  return save(env,s);
}
function monthDays(year,month){return new Date(Date.UTC(year,month,0)).getUTCDate()}
const MONTHS=COPY.months;
async function chooseDateUnit(env,s,d,kind){
  const effective=key(d,s.reset_at,s.utc_offset);
  const [year,month]=effective.split("-").map(Number);
  if(kind==="monthly") return dateChoices(env,s,d,COPY.prompts.chooseMonthDay,Array.from({length:31},(_,i)=>({label:i+1,value:i+1})),"rmonthday:",7);
  if(kind==="yearly") return dateChoices(env,s,d,COPY.prompts.chooseMonth,MONTHS.map((label,i)=>({label,value:i+1})),"ryearmonth:",3);
  return dateChoices(env,s,d,COPY.prompts.chooseYear,Array.from({length:12},(_,i)=>({label:year+i,value:year+i})),"rdateyear:",3);
}
async function showTaskDetail(env,s,t,d,origin="all"){let st=taskState(t,s,d);let title=ui.formatTaskLabel(t,s,d);let body=title+(t.description?"\n\n"+t.description:"");let rows=[];if(origin==="all"){rows.push([{text:COPY.buttons.editName,callback_data:"taskeditname:"+t.id},{text:COPY.buttons.editDescription,callback_data:"taskeditdescription:"+t.id}]);let actions=[];if(st!=="waiting")actions.push({text:st==="done"?"↶":"✓",callback_data:(origin==="home"?"tasktogglehome:":"tasktoggleall:")+t.id});actions.push({text:"🗑",callback_data:"taskdelete:"+t.id});rows.push(actions,[{text:COPY.buttons.back,callback_data:"category:"+(s.return_category||s.current_task_category||"daily")}]);}else{if(st!=="waiting")rows.push([{text:st==="done"?"↶":"✓",callback_data:"tasktogglehome:"+t.id},{text:COPY.buttons.delete,callback_data:"taskdeletehome:"+t.id}]);else rows.push([{text:COPY.buttons.delete,callback_data:"taskdeletehome:"+t.id}]);rows.push([{text:COPY.buttons.back,callback_data:"home"}]);}await screen(env,s,body,{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
async function finishNewTask(env,s,description,d){
  const category=s.return_category||s.current_task_category||(s.pending_task_type==="once"?"once":s.pending_recurrence?.category);
  createTask(s,{text:s.pending_task_text,description,recurrence:s.pending_recurrence,type:s.pending_task_type||"periodic"},d);
  clearPendingFlow(s);
  return showCategory(env,s,category);
}



  const context = {
    tg, deleteMsg, save, ui, screen, showHome, showSettings, showTaskCategory, showCategory,
    clearPendingFlow, intervalArg, prompt, dateChoices, monthDays, MONTHS, chooseDateUnit,
    showTaskDetail, finishNewTask
  };
  return {
    callback: createCallbackHandler(context),
    message: createMessageHandler(context)
  };
}
