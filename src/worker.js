import { pendingTasks as pending, globalNotificationsPaused, taskExpiredAndClearable } from "./domain/recurrence.js";
import { dayKey as key, isWithinTimeWindow as active } from "./utils/time.js";
import {
  loadState as state,
  saveStateWithLock as save,
  claimTelegramUpdate,
  completeTelegramUpdate,
  releaseTelegramUpdate,
  acquireStateLock,
  releaseStateLock
} from "./infrastructure/storage.js";
import { telegramRequest as tg, deleteTelegramMessage as deleteMsg } from "./infrastructure/telegram.js";
import * as telegramUI from "./presentation/telegram-ui.js";
import { createTelegramHandlers } from "./application/telegram-handlers.js";
const { showHome } = telegramUI;

function removeExpiredTasks(s, date) {
  s.tasks = s.tasks.filter(task => !taskExpiredAndClearable(task, s, date));
}

function resetEffectiveDay(s, date) {
  const today = key(date, s.reset_at, s.utc_offset);
  if (s.current_day === today) return;

  s.current_day = today;
  s.last_reminder_at = null;
  s.paused_day = null;
}

async function remind(env, s, d, saveState) {
  if (globalNotificationsPaused(s, d) || !pending(s, d).length || !active(d, s.start, s.end, s.utc_offset)) return;
  const lastReminderAt = s.last_reminder_at ? Date.parse(s.last_reminder_at) : NaN;
  const due = !Number.isFinite(lastReminderAt) ||
    d.getTime() - lastReminderAt >= s.interval * 60000;
  if (!due) return;
  await showHome(env, s, d, { tg, deleteMsg, save: saveState });
  s.last_reminder_at = d.toISOString();
  await saveState(env, s);
}

export default {
  async fetch(req, env) {
    if (req.method !== "POST" || new URL(req.url).pathname !== "/webhook") {
      return new Response("daily-reminder worker");
    }
    if (req.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.WEBHOOK_SECRET) {
      return new Response("unauthorized", { status: 403 });
    }

    const update = await req.json();
    if (!Number.isSafeInteger(update.update_id) || update.update_id < 0) {
      return new Response("invalid Telegram update", { status: 400 });
    }

    const stateLockToken = crypto.randomUUID();
    const locked = await acquireStateLock(env, stateLockToken);
    if (!locked) return new Response("state is busy", { status: 503 });

    try {
      const saveState = (targetEnv, currentState) =>
        save(targetEnv, currentState, stateLockToken);
      const handlers = createTelegramHandlers({
        tg, deleteMsg, save: saveState, ui: telegramUI
      });
      const claimToken = crypto.randomUUID();
      const claim = await claimTelegramUpdate(env, update.update_id, claimToken);
      if (claim === "processed") return new Response("duplicate update");
      if (claim === "busy") return new Response("update is already processing", { status: 503 });

      try {
        const date = new Date();
        const currentState = await state(env, stateLockToken);
        resetEffectiveDay(currentState, date);
        if (
          update.callback_query?.message &&
          String(update.callback_query.message.chat.id) === String(env.CHAT_ID)
        ) {
          await handlers.callback(env, currentState, update.callback_query, date);
        } else if (update.message && String(update.message.chat.id) === String(env.CHAT_ID)) {
          await handlers.message(env, currentState, update.message, date);
        }
        await saveState(env, currentState);
        await completeTelegramUpdate(env, update.update_id, claimToken);
        return new Response("ok");
      } catch (error) {
        try {
          await releaseTelegramUpdate(env, update.update_id, claimToken);
        } catch (releaseError) {
          // The processing lease allows a later Telegram retry to reclaim the update.
        }
        throw error;
      }
    } finally {
      try {
        await releaseStateLock(env, stateLockToken);
      } catch (releaseError) {
        // The lock lease allows a later request to recover the state lock.
      }
    }
  },

  async scheduled(event, env) {
    const stateLockToken = crypto.randomUUID();
    const locked = await acquireStateLock(env, stateLockToken);
    if (!locked) return;

    try {
      const saveState = (targetEnv, currentState) =>
        save(targetEnv, currentState, stateLockToken);
      const date = new Date();
      const currentState = await state(env, stateLockToken);
      resetEffectiveDay(currentState, date);
      removeExpiredTasks(currentState, date);
      await remind(env, currentState, date, saveState);
      await saveState(env, currentState);
    } finally {
      try {
        await releaseStateLock(env, stateLockToken);
      } catch (releaseError) {
        // The lock lease allows a later scheduled run to recover the state lock.
      }
    }
  }
};
