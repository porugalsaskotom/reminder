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

    let update;
    try {
      update = await req.json();
    } catch (error) {
      console.error(JSON.stringify({
        event: "telegram_update_rejected",
        stage: "parse_json",
        outcome: "error",
        error: String(error)
      }));
      return new Response("invalid Telegram update", { status: 400 });
    }

    if (!Number.isSafeInteger(update.update_id) || update.update_id < 0) {
      console.warn(JSON.stringify({
        event: "telegram_update_rejected",
        stage: "validate_update",
        outcome: "invalid"
      }));
      return new Response("invalid Telegram update", { status: 400 });
    }

    const updateType = update.callback_query ? "callback_query" : update.message ? "message" : "other";
    const rawCommand = update.message?.text?.trim().match(/^\\/([a-z0-9_]+)/i)?.[1];
    const command = rawCommand ? "/" + rawCommand.toLowerCase() : undefined;
    const startedAt = Date.now();
    const log = (event, details = {}) => console.log(JSON.stringify({
      event,
      update_id: update.update_id,
      update_type: updateType,
      ...(command ? { command } : {}),
      duration_ms: Date.now() - startedAt,
      ...details
    }));

    log("telegram_update_started", { stage: "received" });
    let stateLockToken;
    try {
      stateLockToken = crypto.randomUUID();
      const locked = await acquireStateLock(env, stateLockToken);
      if (!locked) {
        log("telegram_update_finished", { stage: "acquire_state_lock", outcome: "busy" });
        return new Response("state is busy", { status: 503 });
      }

      try {
        const saveState = (targetEnv, currentState) =>
          save(targetEnv, currentState, stateLockToken);
        const handlers = createTelegramHandlers({
          tg, deleteMsg, save: saveState, ui: telegramUI
        });
        const claimToken = crypto.randomUUID();
        const claim = await claimTelegramUpdate(env, update.update_id, claimToken);
        if (claim === "processed") {
          log("telegram_update_finished", { stage: "claim_update", outcome: "duplicate" });
          return new Response("duplicate update");
        }
        if (claim === "busy") {
          log("telegram_update_finished", { stage: "claim_update", outcome: "busy" });
          return new Response("update is already processing", { status: 503 });
        }

        try {
          log("telegram_update_processing", { stage: "load_state" });
          const date = new Date();
          const currentState = await state(env, stateLockToken);
          resetEffectiveDay(currentState, date);
          if (
            update.callback_query?.message &&
            String(update.callback_query.message.chat.id) === String(env.CHAT_ID)
          ) {
            log("telegram_update_processing", { stage: "handle_callback" });
            await handlers.callback(env, currentState, update.callback_query, date);
          } else if (update.message && String(update.message.chat.id) === String(env.CHAT_ID)) {
            log("telegram_update_processing", { stage: "handle_message" });
            await handlers.message(env, currentState, update.message, date);
          } else {
            log("telegram_update_processing", { stage: "ignore_unmatched_update" });
          }
          log("telegram_update_processing", { stage: "save_state" });
          await saveState(env, currentState);
          await completeTelegramUpdate(env, update.update_id, claimToken);
          log("telegram_update_finished", { stage: "complete_update", outcome: "success" });
          return new Response("ok");
        } catch (error) {
          log("telegram_update_failed", {
            stage: "process_update",
            outcome: "error",
            error: String(error),
            stack: error?.stack
          });
          try {
            await releaseTelegramUpdate(env, update.update_id, claimToken);
          } catch (releaseError) {
            console.error(JSON.stringify({
              event: "telegram_update_release_failed",
              update_id: update.update_id,
              error: String(releaseError)
            }));
          }
          throw error;
        }
      } finally {
        try {
          await releaseStateLock(env, stateLockToken);
        } catch (releaseError) {
          console.error(JSON.stringify({
            event: "telegram_state_lock_release_failed",
            update_id: update.update_id,
            error: String(releaseError)
          }));
        }
      }
    } catch (error) {
      log("telegram_update_failed", {
        stage: "webhook",
        outcome: "error",
        error: String(error),
        stack: error?.stack
      });
      return new Response("internal error", { status: 500 });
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
