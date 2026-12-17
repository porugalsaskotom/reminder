export function parseUtcOffset(value) {
  const match = /^([+-])(\d{2}):(\d{2})$/.exec(value || "");
  if (!match) return null;

  const hours = Number(match[2]);
  const minutes = Number(match[3]);
  if (hours > (match[1] === "-" ? 12 : 14) || minutes > 59 ||
      (hours === 14 && minutes !== 0) || (match[1] === "-" && hours === 12 && minutes !== 0)) {
    return null;
  }

  const total = hours * 60 + minutes;
  return match[1] === "-" ? -total : total;
}

function offsetValue(value) {
  return parseUtcOffset(value) ?? 240;
}

export function parts(date, utcOffset = "+04:00") {
  const local = new Date(date.getTime() + offsetValue(utcOffset) * 60000);
  return {
    year: String(local.getUTCFullYear()),
    month: String(local.getUTCMonth() + 1).padStart(2, "0"),
    day: String(local.getUTCDate()).padStart(2, "0"),
    hour: String(local.getUTCHours()).padStart(2, "0"),
    minute: String(local.getUTCMinutes()).padStart(2, "0")
  };
}

export function clock(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || "");
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}

export function dayKey(date, resetAt = "00:00", utcOffset = "+04:00") {
  const p = parts(date, utcOffset);
  const value = Number(p.hour) * 60 + Number(p.minute);
  const reset = clock(resetAt) || 0;
  const day = new Date(Date.UTC(
    Number(p.year),
    Number(p.month) - 1,
    Number(p.day) - (value < reset ? 1 : 0)
  ));
  return day.getUTCFullYear() + "-" +
    String(day.getUTCMonth() + 1).padStart(2, "0") + "-" +
    String(day.getUTCDate()).padStart(2, "0");
}

export function localDateTimeToUtc(dateKeyValue, timeValue, utcOffset = "+04:00") {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKeyValue || "")) return null;
  const [year, month, day] = dateKeyValue.split("-").map(Number);
  const minutes = clock(timeValue);
  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() + 1 !== month ||
      calendar.getUTCDate() !== day || minutes === null) return null;
  const timestamp = Date.UTC(year, month - 1, day, Math.floor(minutes / 60), minutes % 60) -
    offsetValue(utcOffset) * 60000;
  return new Date(timestamp).toISOString();
}

export function dayStart(dayKeyValue, utcOffset = "+04:00", resetAt = "00:00") {
  const minutes = clock(resetAt) ?? 0;
  const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
  const minute = String(minutes % 60).padStart(2, "0");
  return Date.parse(dayKeyValue + "T" + hour + ":" + minute + ":00Z") -
    offsetValue(utcOffset) * 60000;
}

export function minutesOfDay(date, utcOffset = "+04:00") {
  const p = parts(date, utcOffset);
  return Number(p.hour) * 60 + Number(p.minute);
}

export function isWithinTimeWindow(date, start, end, utcOffset = "+04:00") {
  const from = clock(start);
  const to = clock(end);
  const value = minutesOfDay(date, utcOffset);
  return from === null || to === null || from === to ||
    (from < to ? value >= from && value < to : value >= from || value < to);
}

export function formatTime(date, utcOffset = "+04:00") {
  const p = parts(date, utcOffset);
  return p.hour + ":" + p.minute;
}

export function formatDuration(minutes) {
  return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" +
    String(minutes % 60).padStart(2, "0");
}


export function nextWeekStart(date, resetAt = "00:00", utcOffset = "+04:00") {
  const effectiveDay = dayKey(date, resetAt, utcOffset);
  const monday = new Date(effectiveDay + "T00:00:00Z");
  const weekday = monday.getUTCDay();
  const daysUntilNextMonday = (8 - weekday) % 7 || 7;
  monday.setUTCDate(monday.getUTCDate() + daysUntilNextMonday);
  return dayStart(monday.toISOString().slice(0, 10), utcOffset, resetAt);
}


export function formatDateTime(date, utcOffset = "+04:00") {
  const p = parts(date, utcOffset);
  return p.day + "." + p.month + "." + p.year + " в " + p.hour + ":" + p.minute;
}
