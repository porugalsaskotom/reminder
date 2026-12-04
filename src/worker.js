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
    if (req.method === "GET" && new URL(req.url).pathname === "/__category_check") {
      const current = await state(env);
      const counts = Object.fromEntries(["daily", "monthly", "yearly", "irregular"].map(category => [
        category, current.tasks.filter(task => task.recurrence.category === category).length
      ]));
      const samples = [
        { type: "periodic", category: "daily", start_date: "2026-12-01", unit: "day", value: 1 },
        { type: "periodic", category: "monthly", start_date: "2026-12-01", unit: "month", value: 1 },
        { type: "periodic", category: "yearly", start_date: "2026-12-01", unit: "year", value: 1 },
        { type: "periodic", category: "irregular", start_date: "2026-12-01", unit: "week", value: 3 }
      ];
      return Response.json({
        schema_version: current.schema_version,
        task_count: current.tasks.length,
        category_counts: counts,
        all_valid: current.tasks.every(task => task.recurrence.type === "periodic" &&
          ["daily", "monthly", "yearly", "irregular"].includes(task.recurrence.category)),
        sample_categories: samples.map(recurrence => recurrence.category)
      });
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
