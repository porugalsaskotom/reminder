export const TZ = "Asia/Tbilisi";

export function parts(date) {
  return Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: TZ,
      hour: "2-digit",
      minute: "2-digit",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date).map(part => [part.type, part.value])
  );
}

export function clock(value) {
  const match = /^(\\d{2}):(\\d{2})$/.exec(value || "");
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}

export function dayKey(date, resetAt = "00:00") {
  const p = parts(date);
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

export function dayStart(dayKeyValue) {
  return new Date(dayKeyValue + "T00:00:00+04:00").getTime();
}

export function minutesOfDay(date) {
  const p = parts(date);
  return Number(p.hour) * 60 + Number(p.minute);
}

export function isWithinTimeWindow(date, start, end) {
  const from = clock(start);
  const to = clock(end);
  const value = minutesOfDay(date);
  return from === null || to === null || from === to ||
    (from < to ? value >= from && value < to : value >= from || value < to);
}

export function formatTime(date) {
  return new Intl.DateTimeFormat("ru-RU", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

export function formatDuration(minutes) {
  return String(Math.floor(minutes / 60)).padStart(2, "0") + ":" +
    String(minutes % 60).padStart(2, "0");
}
