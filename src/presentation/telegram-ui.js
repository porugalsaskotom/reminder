import {
  taskRecurrence, taskState, isTaskDone as isDone,
  sortMonthlyTasks as sortMonthly, groupTasks as allGroups,
  pendingTasks as pending, getRecurrenceTypes
} from "../domain/recurrence.js";
import { isWithinTimeWindow as active, formatTime as fmt, formatDuration as it } from "../utils/time.js";

const strike=x=>[...x].map(ch=>ch+"\u0336").join("");
function estimate(s,d){if(!pending(s,d).length)return"нет";if(!s.enabled)return"пауза";let due=s.last_reminder_at?new Date(s.last_reminder_at).getTime()+s.interval*60000:d.getTime();due=Math.max(due,d.getTime());let x=new Date(Math.ceil(due/900000)*900000);for(let i=0;i<96;i++){if(active(x,s.start,s.end))return fmt(x);x=new Date(x.getTime()+900000)}return"не рассчитано"}
function homeKb(s){let rows=pending(s).map(t=>[{text:t.text,callback_data:"done:"+t.id}]);rows.push([{text:"⚙️ настройки",callback_data:"settings"}]);return{inline_keyboard:rows}}
function settingsText(s,d){return"интервал уведомлений: "+it(s.interval)+"\nвремя уведомлений: "+s.start+"-"+s.end+"\nсброс дня: "+s.reset_at+"\nследующее уведомление: "+estimate(s,d)}
function settingsKb(s){return{inline_keyboard:[[{text:"⏱ интервал",callback_data:"setinterval"},{text:"🕘 время",callback_data:"sethours"}],[{text:"🌙 сброс дня",callback_data:"setreset"},{text:s.enabled?"⏸ пауза":"▶ возобновить",callback_data:s.enabled?"pause":"resume"}],[{text:"← к задачам",callback_data:"home"}]]}}
function allText(s,d){let g=allGroups(s,d),out=["все задачи","","ежедневные"];out.push(...(g.daily.length?g.daily.map(t=>(isDone(t,s)?"✓ ":"○ ")+(isDone(t,s)?strike(t.text):t.text)):["задач пока нет"]));out.push("","ежемесячные");out.push(...(g.monthly.length?g.monthly.map(t=>{let st=taskState(t,s,d),mark=st==="done"?"✓ ":st==="waiting"?"◷ ":"○ ";return mark+String(taskRecurrence(t).day).padStart(1,"0")+": "+(st==="done"?strike(t.text):t.text)}):["пока нет задач"]));return out.join("\n")}
function allKb(s,d){let g=allGroups(s,d),rows=g.daily.map(t=>[{text:(isDone(t,s)?"✓ ":"○ ")+(isDone(t,s)?strike(t.text):t.text),callback_data:"task:"+t.id}]);for(let t of g.monthly){let st=taskState(t,s,d);rows.push([{text:(st==="done"?"✓ ":st==="waiting"?"◷ ":"○ ")+String(taskRecurrence(t).day)+": "+(st==="done"?strike(t.text):t.text),callback_data:"task:"+t.id}])}rows.push([{text:"➕ ежедневную",callback_data:"add"},{text:"➕ ежемесячную",callback_data:"addmonthly"}]);rows.push([{text:"← к задачам",callback_data:"home"}]);return{inline_keyboard:rows}}
async function screen(env,s,text,k,deps){if(s.screen_message_id){try{await deps.tg(env,"editMessageText",{chat_id:env.CHAT_ID,message_id:s.screen_message_id,text,reply_markup:k});return}catch(e){if(String(e).includes("message is not modified"))return}}
let r=await deps.tg(env,"sendMessage",{chat_id:env.CHAT_ID,text,reply_markup:k});s.screen_message_id=r.message_id}
async function cleanOldScreens(env,s,deps){let ids=[...(s.section_message_ids||[]),s.screen_message_id,s.settings_message_id,s.all_tasks_message_id,s.list_message_ids?.daily,s.main_message_id,s.reminder_message_id];for(let id of new Set(ids))if(id)await deps.deleteMsg(env,id);s.screen_message_id=null;s.section_message_ids=[];s.settings_message_id=null;s.all_tasks_message_id=null;s.list_message_ids={};s.main_message_id=null;s.reminder_message_id=null}
async function showSections(env,s,d,all=false,deps){
  await cleanOldScreens(env,s,deps);
  const groups = getRecurrenceTypes().map(definition => {
    const tasks = s.tasks.filter(t => taskRecurrence(t).type === definition.type);
    const sorted = typeof definition.sortTasks === "function"
      ? definition.sortTasks(tasks,d,s)
      : tasks.sort((a,b)=>a.id-b.id);
    return { definition, tasks: sorted };
  });
  const ids = [];
  for (const group of groups) {
    const { definition, tasks } = group;
    const visible = all ? tasks : tasks.filter(t => taskState(t,s,d) === "active");
    if (!all && !visible.length) continue;
    const rows = visible.map(t => {
      const status = taskState(t,s,d);
      const mark = status === "done" ? "✓ " : status === "waiting" ? "◷ " : "○ ";
      const recurrence = taskRecurrence(t);
      const prefix = recurrence.type === "monthly" ? String(recurrence.day) + ": " : "";
      const label = (all ? mark : "") + prefix + (all && status === "done" ? strike(t.text) : t.text);
      return [{ text: label, callback_data: all ? "task:"+t.id : "done:"+t.id }];
    });
    const message = await deps.tg(env,"sendMessage",{
      chat_id:env.CHAT_ID,
      text:definition.ui?.sectionLabel || definition.type,
      reply_markup:{inline_keyboard:rows}
    });
    ids.push(message.message_id);
  }
  if (all) {
    const addRows = getRecurrenceTypes()
      .filter(definition => definition.ui?.addLabel && definition.ui?.creation)
      .map(definition => [{text:"➕ "+definition.ui.addLabel,callback_data:"addtype:"+definition.type}]);
    addRows.push([{text:"← к задачам",callback_data:"home"}]);
    const message = await deps.tg(env,"sendMessage",{
      chat_id:env.CHAT_ID,text:"добавить",
      reply_markup:{inline_keyboard:addRows}
    });
    ids.push(message.message_id);
  }
  s.section_message_ids=ids;
  s.screen_message_id=null;
  await deps.save(env,s);
}
async function showHome(env,s,d,deps){await deps.tg(env,"setMyCommands",{commands:[{command:"current_tasks",description:"current tasks"},{command:"all_tasks",description:"all tasks"},{command:"settings",description:"settings"}]});s.menu_configured=true;return showSections(env,s,d,false,deps)}
async function showSettings(env,s,d,deps){await cleanOldScreens(env,s,deps);await screen(env,s,settingsText(s,d),settingsKb(s),deps);await deps.save(env,s)}
async function showAll(env,s,d,deps){return showSections(env,s,d,true,deps)}


export {
  estimate, homeKb, settingsText, settingsKb, allText, allKb,
  screen, cleanOldScreens, showSections, showHome, showSettings, showAll
};
