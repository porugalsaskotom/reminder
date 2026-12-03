import {
  taskRecurrence, taskState, pendingTasks as pending, isTaskDone as isDone,
  sortMonthlyTasks as sortMonthly, groupTasks as allGroups, resetTaskForNewDay
} from "./domain/recurrence.js";
import { clock, dayKey as key, isWithinTimeWindow as active } from "./utils/time.js";
import { loadState as state, saveState as save } from "./infrastructure/storage.js";
import { telegramRequest as tg, deleteTelegramMessage as deleteMsg } from "./infrastructure/telegram.js";
import {
  screen, cleanOldScreens, showSections, showHome, showSettings, showAll,
  settingsText, settingsKb, estimate
} from "./presentation/telegram-ui.js";


function intervalArg(x){let m=/^(\d{2}):(\d{2})$/.exec(x);if(!m)return null;let h=+m[1],n=+m[2],v=h*60+n;return h<=24&&n<60&&v>=1&&v<=1440&&(h<24||n===0)?v:null}
async function prompt(env,s,d,text,action){s.pending_action=action;await screen(env,s,text,{inline_keyboard:[[{text:"← отмена",callback_data:action==="remove"?"settings":"settings"}]]},{tg,deleteMsg,save});await save(env,s)}
async function showTaskDetail(env,s,t,d){let st=taskState(t,s,d);let status=st==="done"?"✓ выполнена":st==="waiting"?"◷ ещё не вышла":"○ не выполнена";let title=(taskRecurrence(t).type==="monthly"?String(taskRecurrence(t).day)+": ":"")+t.text;let rows=[[{text:st==="done"?"↶ отменить выполнение":"✓ отметить выполненной",callback_data:"tasktoggle:"+t.id}],[{text:"✏️ изменить название",callback_data:"taskeditname:"+t.id}]];if(taskRecurrence(t).type==="monthly")rows.push([{text:"📅 изменить день месяца",callback_data:"taskeditday:"+t.id}]);rows.push([{text:"🗑 удалить",callback_data:"taskdelete:"+t.id}],[{text:"← ко всем задачам",callback_data:"all"}]);await screen(env,s,title+"\n"+status,{inline_keyboard:rows});return save(env,s)}
async function callback(env,s,c,d){try{await tg(env,"answerCallbackQuery",{callback_query_id:c.id})}catch(e){}let x=c.data||"";
if(x==="noop")return;
if(x==="home")return showHome(env,s,d,{tg,deleteMsg,save});
if(x==="settings")return showSettings(env,s,d,{tg,deleteMsg,save});
if(x==="all")return showAll(env,s,d,{tg,deleteMsg,save});
if(x.startsWith("homemonthtoggle:")){let t=s.tasks.find(t=>t.id===+x.slice(16));if(t&&taskRecurrence(t).type==="monthly"&&taskState(t,s,d)==="done")t.last_completed_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("done:")){let t=s.tasks.find(t=>t.id===+x.slice(5));if(t)t.last_completed_at=d.toISOString();s.last_reminder_at=null;return showHome(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("task:")){let t=s.tasks.find(t=>t.id===+x.slice(5));if(!t)return showAll(env,s,d,{tg,deleteMsg,save});return showTaskDetail(env,s,t,d)}
if(x.startsWith("taskeditname:")){let id=+x.slice(13),t=s.tasks.find(t=>t.id===id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});s.editing_task_id=id;s.pending_action="editname";return prompt(env,s,d,"напиши новое название задачи","editname")}
if(x.startsWith("taskeditday:")){let id=+x.slice(12),t=s.tasks.find(t=>t.id===id);if(!t||taskRecurrence(t).type!=="monthly")return showAll(env,s,d,{tg,deleteMsg,save});s.editing_task_id=id;s.pending_action="editday";let rows=[];for(let i=1;i<=31;i++){if(!rows.length||rows[rows.length-1].length===4)rows.push([]);rows[rows.length-1].push({text:String(i),callback_data:"monthday:"+i})}rows.push([{text:"← отмена",callback_data:"task:"+id}]);await screen(env,s,"выбери новый день месяца",{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("tasktoggle:")){let t=s.tasks.find(t=>t.id===+x.slice(11));if(t){let st=taskState(t,s,d);if(st==="active")t.last_completed_at=d.toISOString();else if(st==="done")t.last_completed_at=null}return showAll(env,s,d,{tg,deleteMsg,save})}
if(x.startsWith("taskdelete:")){let id=+x.slice(11),t=s.tasks.find(t=>t.id===id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});await screen(env,s,"удалить задачу «"+t.text+"»?",{inline_keyboard:[[{text:"да, удалить",callback_data:"taskdelconfirm:"+id}],[{text:"← отмена",callback_data:"task:"+id}]]},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("taskdelconfirm:")){let id=+x.slice(15);s.tasks=s.tasks.filter(t=>t.id!==id);return showAll(env,s,d,{tg,deleteMsg,save})}
if(x==="add"){s.return_view="all";return prompt(env,s,d,"напиши текст новой ежедневной задачи","add")}
if(x==="addmonthly"){s.return_view="all";s.pending_action="monthly_day";let rows=[];for(let i=1;i<=31;i++){if(!rows.length||rows[rows.length-1].length===4)rows.push([]);rows[rows.length-1].push({text:String(i),callback_data:"monthday:"+i})}rows.push([{text:"← отмена",callback_data:"all"}]);await screen(env,s,"выбери день месяца",{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("monthday:")){let day=+x.slice(9);if(day<1||day>31)return;if(s.pending_action==="editday"){let t=s.tasks.find(t=>t.id===s.editing_task_id);if(!t)return showAll(env,s,d,{tg,deleteMsg,save});if(t.recurrence)t.recurrence.day=day;else{t.recurrence={type:"monthly",day};delete t.period;delete t.schedule;}s.pending_action=null;s.editing_task_id=null;return showTaskDetail(env,s,t,d)}s.return_view="all";s.pending_month_day=day;return prompt(env,s,d,"день месяца: "+day+"\nтеперь напиши текст ежемесячной задачи","monthly_text")}
if(x==="remove"){s.return_view="all";s.pending_action="remove";let rows=s.tasks.map(t=>[{text:t.text,callback_data:"del:"+t.id}]);rows.push([{text:"← настройки",callback_data:"settings"}]);await screen(env,s,"выбери задачу для удаления",{inline_keyboard:rows},{tg,deleteMsg,save});return save(env,s)}
if(x.startsWith("del:")){s.tasks=s.tasks.filter(t=>t.id!==+x.slice(4));s.pending_action=null;return showAll(env,s,d,{tg,deleteMsg,save})}
if(x==="setinterval"){s.return_view="settings";return prompt(env,s,d,"напиши интервал в формате ЧЧ:ММ","setinterval")}
if(x==="sethours"){s.return_view="settings";return prompt(env,s,d,"напиши время уведомлений в формате ЧЧ:ММ-ЧЧ:ММ","sethours")}
if(x==="setreset"){s.return_view="settings";return prompt(env,s,d,"напиши время сброса дня в формате ЧЧ:ММ","setreset")}
if(x==="pause")s.enabled=false;if(x==="resume")s.enabled=true;return showSettings(env,s,d,{tg,deleteMsg,save})}
async function message(env,s,m,d){await deleteMsg(env,m.message_id);let text=(m.text||"").trim();if(!text)return;let command=text.split(/\s+/)[0].split("@")[0].toLowerCase();if(command==="/current_tasks")return showHome(env,s,d,{tg,deleteMsg,save});if(command==="/settings")return showSettings(env,s,d,{tg,deleteMsg,save});if(command==="/all_tasks")return showAll(env,s,d,{tg,deleteMsg,save});if(command==="/start"||command==="/home")return showHome(env,s,d,{tg,deleteMsg,save});
if(s.pending_action==="editname"){if(text.length>180)return prompt(env,s,d,"название слишком длинное, попробуй короче","editname");let t=s.tasks.find(t=>t.id===s.editing_task_id);if(!t){s.pending_action=null;s.editing_task_id=null;return showAll(env,s,d,{tg,deleteMsg,save})}t.text=text;s.pending_action=null;s.editing_task_id=null;return showTaskDetail(env,s,t,d)}
if(s.pending_action==="add"){if(text.length>180)return prompt(env,s,d,"задача слишком длинная, попробуй короче","add");s.tasks.push({id:s.next_task_id++,text,recurrence:{type:"daily"},last_completed_at:null});s.pending_action=null;return showAll(env,s,d,{tg,deleteMsg,save})}
if(s.pending_action==="monthly_text"){if(text.length>180)return prompt(env,s,d,"задача слишком длинная, попробуй короче","monthly_text");s.tasks.push({id:s.next_task_id++,text,recurrence:{type:"monthly",day:s.pending_month_day||1},last_completed_at:null});s.pending_month_day=null;s.pending_action=null;return showAll(env,s,d,{tg,deleteMsg,save})}
if(s.pending_action==="setinterval"){let v=intervalArg(text);if(!v)return prompt(env,s,d,"формат интервала: ЧЧ:ММ","setinterval");s.interval=v}
else if(s.pending_action==="sethours"){let a=/^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(text);if(!a||clock(a[1])===null||clock(a[2])===null)return prompt(env,s,d,"формат времени: ЧЧ:ММ-ЧЧ:ММ","sethours");s.start=a[1];s.end=a[2]}
else if(s.pending_action==="setreset"){if(clock(text)===null)return prompt(env,s,d,"формат времени: ЧЧ:ММ","setreset");s.reset_at=text;s.current_day=key(d,s.reset_at)}
s.pending_action=null;let back=s.return_view==="all"?showAll:showSettings;s.return_view=null;return back(env,s,d)}
async function remind(env,s,d){if(!s.enabled||!pending(s,d).length||!active(d,s.start,s.end))return;let due=!s.last_reminder_at||d.getTime()-new Date(s.last_reminder_at).getTime()>=s.interval*60000;if(!due)return;await showHome(env,s,d,{tg,deleteMsg,save});s.last_reminder_at=d.toISOString();await save(env,s)}
export default{async fetch(req,env){if(req.method!=="POST"||new URL(req.url).pathname!=="/webhook")return new Response("daily-reminder worker");if(req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==env.WEBHOOK_SECRET)return new Response("unauthorized",{status:403});let u=await req.json(),d=new Date(),s=await state(env);let today=key(d,s.reset_at);if(s.current_day!==today){s.current_day=today;s.last_reminder_at=null;s.tasks=s.tasks.map(resetTaskForNewDay);await showHome(env,s,d,{tg,deleteMsg,save})}if(u.callback_query)await callback(env,s,u.callback_query,d);else if(u.message&&String(u.message.chat.id)===String(env.CHAT_ID))await message(env,s,u.message,d);await save(env,s);return new Response("ok")},async scheduled(e,env){let d=new Date(),s=await state(env),today=key(d,s.reset_at);if(s.current_day!==today){s.current_day=today;s.last_reminder_at=null;s.tasks=s.tasks.map(resetTaskForNewDay);await showHome(env,s,d,{tg,deleteMsg,save})}await remind(env,s,d);await save(env,s)}};
