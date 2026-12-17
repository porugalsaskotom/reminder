import { clock, dayKey as key, nextWeekStart, parseUtcOffset } from "../utils/time.js";
import { COPY } from "../presentation/copy.js";
import { pauseOptionsKeyboard } from "./pause-options.js";

export function createSettingsFlow(context) {
  const { tg, deleteMsg, save, screen, showSettings, showCategory, clearPendingFlow, prompt } = context;

  function intervalArg(value) {
    const match = /^(\d{2}):(\d{2})$/.exec(value);
    if (!match) return null;
    const hours = +match[1];
    const minutes = +match[2];
    const total = hours * 60 + minutes;
    return hours <= 24 && minutes < 60 && total >= 1 &&
      total <= 1440 && (hours < 24 || minutes === 0) ? total : null;
  }

  function handlesCallback(data) {
    return ["pause", "pause_until_tomorrow", "pause_until_week", "pause_forever", "setinterval",
      "sethours", "setreset", "settimezone", "resume"].includes(data);
  }

  async function handleCallback(env, s, data, d) {
    if (data === "pause") {
      return screen(env, s, COPY.prompts.pause, pauseOptionsKeyboard({
        pauseToday: "pause_until_tomorrow",
        pauseWeek: "pause_until_week",
        pauseForever: "pause_forever",
        back: "settings"
      }), { tg, deleteMsg, save });
    }
    if (data === "pause_until_tomorrow") {
      s.enabled = true;
      s.paused_day = key(d, s.reset_at, s.utc_offset);
      s.paused_until = null;
      s.last_reminder_at = null;
      return showSettings(env, s, d, { tg, deleteMsg, save });
    }
    if (data === "pause_until_week") {
      s.enabled = true;
      s.paused_day = null;
      s.paused_until = new Date(nextWeekStart(d, s.reset_at, s.utc_offset)).toISOString();
      s.last_reminder_at = null;
      return showSettings(env, s, d, { tg, deleteMsg, save });
    }
    if (data === "pause_forever") {
      s.enabled = false;
      s.paused_day = null;
      s.paused_until = null;
      s.last_reminder_at = null;
      return showSettings(env, s, d, { tg, deleteMsg, save });
    }
    if (data === "resume") {
      s.enabled = true;
      s.paused_day = null;
      s.paused_until = null;
      s.last_reminder_at = null;
      return showSettings(env, s, d, { tg, deleteMsg, save });
    }

    const prompts = {
      setinterval: COPY.prompts.interval,
      sethours: COPY.prompts.hours,
      setreset: COPY.prompts.reset,
      settimezone: COPY.prompts.timezone
    };
    if (!prompts[data]) return;
    clearPendingFlow(s);
    s.return_view = "settings";
    return prompt(env, s, d, prompts[data], data);
  }

  function handlesMessage(s) {
    return ["settimezone", "setinterval", "sethours", "setreset"].includes(s.pending_action);
  }

  async function handleMessage(env, s, text, d) {
    if (s.pending_action === "settimezone") {
      const nextOffset = parseUtcOffset(text);
      if (nextOffset === null) return prompt(env, s, d, COPY.validation.invalidTimezone, "settimezone");
      const previousDay = key(d, s.reset_at, s.utc_offset);
      const nextDay = key(d, s.reset_at, text);
      s.utc_offset = text;
      s.current_day = nextDay;
      if (previousDay !== nextDay) {
        s.last_reminder_at = null;
        s.paused_day = null;
      }
    } else if (s.pending_action === "setinterval") {
      const value = intervalArg(text);
      if (!value) return prompt(env, s, d, COPY.validation.invalidInterval, "setinterval");
      s.interval = value;
    } else if (s.pending_action === "sethours") {
      const match = /^(\d{2}:\d{2})-(\d{2}:\d{2})$/.exec(text);
      if (!match || clock(match[1]) === null || clock(match[2]) === null) {
        return prompt(env, s, d, COPY.validation.invalidHours, "sethours");
      }
      s.start = match[1];
      s.end = match[2];
    } else if (s.pending_action === "setreset") {
      if (clock(text) === null) return prompt(env, s, d, COPY.validation.invalidReset, "setreset");
      const previousDay = key(d, s.reset_at, s.utc_offset);
      const nextDay = key(d, text, s.utc_offset);
      s.reset_at = text;
      s.current_day = nextDay;
      if (previousDay !== nextDay) {
        s.last_reminder_at = null;
        s.paused_day = null;
      }
    }

    const back = s.return_view === "category" ? showCategory : showSettings;
    const category = s.return_category || s.current_task_category;
    clearPendingFlow(s);
    return back(env, s, d, category);
  }

  return { handlesCallback, handleCallback, handlesMessage, handleMessage };
}
