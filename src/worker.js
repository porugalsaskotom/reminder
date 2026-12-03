import {
  taskRecurrence, taskState, pendingTasks as pending, isTaskDone as isDone,
  sortMonthlyTasks as sortMonthly, groupTasks as allGroups, resetTaskForNewDay
} from "./domain/recurrence.js";
import { clock, dayKey as key, isWithinTimeWindow as active } from "./utils/time.js";
import { loadState as state, saveState as save } from "./infrastructure/storage.js";
import { telegramRequest as tg, deleteTelegramMessage as deleteMsg } from "./infrastructure/telegram.js";
import * as telegramUI from "./presentation/telegram-ui.js";
import { createTelegramHandlers } from "./application/telegram-handlers.js";
const { showHome } = telegramUI;


const handlers = createTelegramHandlers({ tg, deleteMsg, save, ui: telegramUI });
async function remind(env,s,d){if(!s.enabled||!pending(s,d).length||!active(d,s.start,s.end))return;let due=!s.last_reminder_at||d.getTime()-new Date(s.last_reminder_at).getTime()>=s.interval*60000;if(!due)return;await showHome(env,s,d,{tg,deleteMsg,save});s.last_reminder_at=d.toISOString();await save(env,s)}
export default{async fetch(req,env){if(req.method!=="POST"||new URL(req.url).pathname!=="/webhook")return new Response("daily-reminder worker");if(req.headers.get("X-Telegram-Bot-Api-Secret-Token")!==env.WEBHOOK_SECRET)return new Response("unauthorized",{status:403});let u=await req.json(),d=new Date(),s=await state(env);let today=key(d,s.reset_at);if(s.current_day!==today){s.current_day=today;s.last_reminder_at=null;s.tasks=s.tasks.map(resetTaskForNewDay);await showHome(env,s,d,{tg,deleteMsg,save})}if(u.callback_query)await handlers.callback(env,s,u.callback_query,d);else if(u.message&&String(u.message.chat.id)===String(env.CHAT_ID))await handlers.message(env,s,u.message,d);await save(env,s);return new Response("ok")},async scheduled(e,env){let d=new Date(),s=await state(env),today=key(d,s.reset_at);if(s.current_day!==today){s.current_day=today;s.last_reminder_at=null;s.tasks=s.tasks.map(resetTaskForNewDay);await showHome(env,s,d,{tg,deleteMsg,save})}await remind(env,s,d);await save(env,s)}};
