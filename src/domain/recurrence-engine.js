import { dayKey, dayStart } from "../utils/time.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const UNITS = new Set(["day", "week", "month", "year"]);

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year ||
      date.getUTCMonth() + 1 !== month ||
      date.getUTCDate() !== day) return null;
  return { year, month, day, date };
}

function formatDate(date) {
  return date.getUTCFullYear() + "-" +
    String(date.getUTCMonth() + 1).padStart(2, "0") + "-" +
    String(date.getUTCDate()).padStart(2, "0");
}

function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function dateAtIndex(recurrence, index) {
  const anchor = parseDate(recurrence?.start_date);
  const value = Number(recurrence?.value);
  const unit = recurrence?.unit;
  if (!anchor || !Number.isSafeInteger(value) || value < 1 ||
      !UNITS.has(unit) || !Number.isSafeInteger(index) || index < 0) return null;

  if (unit === "day" || unit === "week") {
    const step = value * (unit === "week" ? 7 : 1);
    if (!Number.isSafeInteger(step * index)) return null;
    return formatDate(new Date(anchor.date.getTime() + step * index * DAY_MS));
  }

  if (unit === "month") {
    const monthIndex = anchor.year * 12 + anchor.month - 1 + value * index;
    const year = Math.floor(monthIndex / 12);
    const month = monthIndex % 12 + 1;
    const day = Math.min(anchor.day, daysInMonth(year, month));
    return formatDate(new Date(Date.UTC(year, month - 1, day)));
  }

  const year = anchor.year + value * index;
  const day = Math.min(anchor.day, daysInMonth(year, anchor.month));
  return formatDate(new Date(Date.UTC(year, anchor.month - 1, day)));
}

function compareDateKeys(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function estimateOccurrenceIndex(recurrence, effectiveDate) {
  const anchor = parseDate(recurrence.start_date);
  const current = parseDate(effectiveDate);
  const value = Number(recurrence.value);
  if (!anchor || !current || !Number.isSafeInteger(value) || value < 1 ||
      !UNITS.has(recurrence.unit)) return null;
  if (compareDateKeys(effectiveDate, recurrence.start_date) < 0) return -1;

  let index;
  if (recurrence.unit === "day" || recurrence.unit === "week") {
    const step = value * (recurrence.unit === "week" ? 7 : 1);
    index = Math.floor((current.date.getTime() - anchor.date.getTime()) / (step * DAY_MS));
  } else if (recurrence.unit === "month") {
    const months = (current.year - anchor.year) * 12 + current.month - anchor.month;
    index = Math.floor(months / value);
  } else {
    index = Math.floor((current.year - anchor.year) / value);
  }

  index = Math.max(0, index);
  let occurrence = dateAtIndex(recurrence, index);
  while (occurrence && compareDateKeys(occurrence, effectiveDate) > 0 && index > 0) {
    index -= 1;
    occurrence = dateAtIndex(recurrence, index);
  }
  while (occurrence) {
    const next = dateAtIndex(recurrence, index + 1);
    if (!next || compareDateKeys(next, effectiveDate) > 0) break;
    index += 1;
    occurrence = next;
  }
  return occurrence ? index : null;
}

export function isValidPeriodicRecurrence(recurrence) {
  return Boolean(
    parseDate(recurrence?.start_date) &&
    UNITS.has(recurrence?.unit) &&
    Number.isSafeInteger(Number(recurrence?.value)) &&
    Number(recurrence.value) >= 1
  );
}

export function periodicOccurrenceDate(recurrence, index) {
  return dateAtIndex(recurrence, index);
}

export function currentOccurrence(recurrence, state, date = new Date()) {
  if (!isValidPeriodicRecurrence(recurrence)) return null;
  const effectiveDate = state.current_day ||
    dayKey(date, state.reset_at, state.utc_offset);
  const index = estimateOccurrenceIndex(recurrence, effectiveDate);
  if (index === null || index < 0) return null;
  return { index, date: dateAtIndex(recurrence, index) };
}

export function periodicTaskState(task, state, date = new Date()) {
  const recurrence = task?.recurrence;
  if (!isValidPeriodicRecurrence(recurrence)) return "unsupported";

  const effectiveDate = state.current_day ||
    dayKey(date, state.reset_at, state.utc_offset);
  const index = estimateOccurrenceIndex(recurrence, effectiveDate);
  if (index === null) return "unsupported";
  if (index < 0) return "waiting";

  const occurrenceDate = dateAtIndex(recurrence, index);
  const dueAt = dayStart(occurrenceDate, state.utc_offset, state.reset_at);
  const completedAt = task.last_completed_at
    ? new Date(task.last_completed_at).getTime()
    : 0;

  return completedAt >= dueAt ? "done" : "active";
}
