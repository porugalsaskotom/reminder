import { pendingTasks as pending } from "./domain/recurrence.js";
import { dayKey as key, isWithinTimeWindow as active } from "./utils/time.js";
import { loadState as state, saveState as save } from "./infrastructure/storage.js";
import { telegramRequest as tg, deleteTelegramMessage as deleteMsg } from "./infrastructure/telegram.js";
import * as telegramUI from "./presentation/telegram-ui.js";
import { createTelegramHandlers } from "./application/telegram-handlers.js";
const { showHome } = telegramUI;

const handlers = createTelegramHandlers({ tg, deleteMsg, save, ui: telegramUI });

async function remind(env, s, d) {
  if (!s.enabled || !pending(s, d).length || !active(d, s.start, s.end, s.utc_offset)) return;
  const due = !s.last_reminder_at ||
    d.getTime() - new Date(s.last_reminder_at).getTime() >= s.interval * 60000;
  if (!due) return;
  await showHome(env, s, d, { tg, deleteMsg, save });
  s.last_reminder_at = d.toISOString();
  await save(env, s);
}

export default {
  async fetch(req, env) {
    if (req.method === "GET" && new URL(req.url).pathname === "/__migration_check") {
      const currentState = await state(env);
      return new Response(JSON.stringify({
        schema_version: currentState.schema_version,
        task_count: currentState.tasks.length,
        tasks: currentState.tasks
      }), { headers: { "content-type": "application/json; charset=utf-8" } });
    }
    if (req.method !== "POST" || new URL(req.url).pathname !== "/webhook") {
      return new Response("daily-reminder worker");
    }
    if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) {
      return new Response("unauthorized", { status: 403 });
    }
    const update = await req.json();
    const date = new Date();
    const currentState = await state(env);
    const today = key(date, currentState.reset_at, currentState.utc_offset);
    if (currentState.current_day !== today) {
      currentState.current_day = today;
      currentState.last_reminder_at = null;
      await showHome(env, currentState, date, { tg, deleteMsg, save });
    }
    if (update.callback_query) {
      await handlers.callback(env, currentState, update.callback_query, date);
    } else if (update.message && String(update.message.chat.id) === String(env.CHAT_ID)) {
      await handlers.message(env, currentState, update.message, date);
    }
    await save(env, currentState);
    return new Response("ok");
  },

  async scheduled(event, env) {
    const date = new Date();
    const currentState = await state(env);
    const today = key(date, currentState.reset_at, currentState.utc_offset);
    if (currentState.current_day !== today) {
      currentState.current_day = today;
      currentState.last_reminder_at = null;
      await showHome(env, currentState, date, { tg, deleteMsg, save });
    }
    await remind(env, currentState, date);
    await save(env, currentState);
  }
};
