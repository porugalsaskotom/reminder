import { dayKey, dayStart } from "../utils/time.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const UNITS = new Set(["day", "week", "month", "year"]);

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month ||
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
    return formatDate(new Date(Date.UTC(year, month - 1,
      Math.min(recurrence.anchor_day ?? anchor.day, daysInMonth(year, month)))));
  }

  const year = anchor.year + value * index;
  const anchorMonth = recurrence.anchor_month ?? anchor.month;
  const anchorDay = recurrence.anchor_day ?? anchor.day;
  return formatDate(new Date(Date.UTC(year, anchorMonth - 1,
    Math.min(anchorDay, daysInMonth(year, anchorMonth)))));
}

function compareDateKeys(a, b) {
  return a < b ? -1 : a > b ? 1 : 0;
}

function occurrenceIndex(recurrence, effectiveDate) {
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

export function nextMonthlyStartDate(day, effectiveDate) {
  const current = parseDate(effectiveDate);
  if (!current || !Number.isInteger(day) || day < 1 || day > 31) return null;
  let year = current.year;
  let month = current.month;
  let candidate = formatDate(new Date(Date.UTC(year, month - 1, Math.min(day, daysInMonth(year, month)))));
  if (compareDateKeys(candidate, effectiveDate) < 0) {
    month += 1;
    if (month > 12) { month = 1; year += 1; }
    candidate = formatDate(new Date(Date.UTC(year, month - 1, Math.min(day, daysInMonth(year, month)))));
  }
  return { start_date: candidate, anchor_day: day };
}

export function nextYearlyStartDate(month, day, effectiveDate) {
  const current = parseDate(effectiveDate);
  if (!current || !Number.isInteger(month) || month < 1 || month > 12 ||
      !Number.isInteger(day) || day < 1 || day > 31) return null;
  let year = current.year;
  let candidate = formatDate(new Date(Date.UTC(year, month - 1, Math.min(day, daysInMonth(year, month)))));
  if (compareDateKeys(candidate, effectiveDate) < 0) {
    year += 1;
    candidate = formatDate(new Date(Date.UTC(year, month - 1, Math.min(day, daysInMonth(year, month)))));
  }
  return { start_date: candidate, anchor_month: month, anchor_day: day };
}

export function isValidPeriodicRecurrence(recurrence) {
  return Boolean(
    parseDate(recurrence?.start_date) &&
    UNITS.has(recurrence?.unit) &&
    Number.isSafeInteger(Number(recurrence?.value)) &&
    Number(recurrence.value) >= 1 &&
    Number(recurrence.value) <= 100000 &&
    (recurrence.anchor_day === undefined || (Number.isInteger(recurrence.anchor_day) && recurrence.anchor_day >= 1 && recurrence.anchor_day <= 31)) &&
    (recurrence.anchor_month === undefined || (Number.isInteger(recurrence.anchor_month) && recurrence.anchor_month >= 1 && recurrence.anchor_month <= 12))
  );
}

function taskEndTimestamp(task) {
  const timestamp = typeof task?.ends_at === "string" ? Date.parse(task.ends_at) : NaN;
  return Number.isFinite(timestamp) ? timestamp : null;
}

function currentOccurrenceIndex(task, state, date) {
  const recurrence = task.recurrence;
  const effectiveDate = dayKey(date, state.reset_at, state.utc_offset);
  const currentIndex = occurrenceIndex(recurrence, effectiveDate);
  if (currentIndex === null) return null;

  const endsAt = taskEndTimestamp(task);
  if (endsAt === null || date.getTime() < endsAt) return currentIndex;

  const endDate = dayKey(new Date(endsAt), state.reset_at, state.utc_offset);
  const lastEligibleIndex = occurrenceIndex(recurrence, endDate);
  return lastEligibleIndex === null ? null : Math.min(currentIndex, lastEligibleIndex);
}

export function periodicTaskDueAt(task, state, date = new Date()) {
  const recurrence = task?.recurrence;
  if (!isValidPeriodicRecurrence(recurrence)) return null;

  const index = currentOccurrenceIndex(task, state, date);
  if (index === null || index < 0) return null;
  const dueDate = dateAtIndex(recurrence, index);
  return dueDate ? dayStart(dueDate, state.utc_offset, state.reset_at) : null;
}

export function periodicTaskState(task, state, date = new Date()) {
  const recurrence = task?.recurrence;
  if (!isValidPeriodicRecurrence(recurrence)) return "unsupported";

  const index = currentOccurrenceIndex(task, state, date);
  if (index === null) return "unsupported";
  if (index < 0) return "waiting";

  const dueDate = dateAtIndex(recurrence, index);
  if (!dueDate) return "unsupported";

  const dueAt = dayStart(dueDate, state.utc_offset, state.reset_at);
  const completedAt = task.last_completed_at
    ? new Date(task.last_completed_at).getTime()
    : 0;
  return completedAt >= dueAt ? "done" : "active";
}

export function periodicTaskNextDueAt(task, state, date = new Date()) {
  const recurrence = task?.recurrence;
  if (!isValidPeriodicRecurrence(recurrence)) return null;

  const effectiveDate = dayKey(date, state.reset_at, state.utc_offset);
  const index = occurrenceIndex(recurrence, effectiveDate);
  if (index === null) return null;
  const nextIndex = index < 0 ? 0 : index + 1;
  const nextDate = dateAtIndex(recurrence, nextIndex);
  if (!nextDate) return null;
  const nextAt = dayStart(nextDate, state.utc_offset, state.reset_at);
  const endsAt = taskEndTimestamp(task);
  return endsAt !== null && nextAt > endsAt ? null : nextAt;
}
