# Unified periodic recurrence model

## Goal

Replace the separate daily, monthly, and yearly recurrence data models with one periodic recurrence model. Every task is periodic; the selected unit and interval describe how often it becomes due. Recurrence calculation is shared domain logic, composed by the recurrence registry rather than implemented through class inheritance.

This document defines the canonical model and migration rules implemented by the current refactor.

## Canonical task data

Every task stores:

```js
{
  id: 1,
  text: "Water the plant",
  description: "Use the small watering can",
  recurrence: {
    type: "periodic",
    category: "irregular",
    start_date: "2026-12-05",
    unit: "week",
    value: 3
  },
  last_completed_at: null
}
```

- `type` is always `periodic`. `category` is a presentation/creation category: `daily`, `monthly`, `yearly`, or `irregular`; it does not select a different calculation algorithm.
- `start_date` is an ISO calendar date (`YYYY-MM-DD`) in the bot's configured fixed UTC offset. It is the immutable schedule anchor.
- `unit` is one of `day`, `week`, `month`, or `year`.
- `value` is a positive integer.
- Weeks are an exact seven-day multiple. Three weeks means 21 calendar days.
- Months and years are calendar intervals, not approximations in days.
- The recurrence anchor does not move when a task is completed late or early.

The task description is optional. Newly created tasks may store an empty string when the user selects the `🚫` button; existing migrated tasks with no description also remain empty. Migration must not invent content.

## Calendar and time semantics

All date calculations use the existing fixed `utc_offset` and shared `reset_at` setting.

A calendar date D becomes the effective task day at `reset_at` in the configured UTC offset. A task scheduled for D becomes due at that boundary, not at midnight. The same rule applies to day, week, month, and year intervals.

The effective date is obtained through `dayKey(date, state.reset_at, state.utc_offset)`. The due instant for a calendar date is obtained through `dayStart(date, state.utc_offset, state.reset_at)`.

The configured offset is fixed; daylight-saving transitions are not inferred.

## Occurrence calculation

The recurrence engine calculates occurrences from the immutable `start_date`, never from `last_completed_at` and never by repeatedly adding to a previously clamped occurrence.

- Day: add `value` calendar days.
- Week: add `value * 7` calendar days.
- Month: add `value` calendar months while retaining the anchor day where possible. If that day does not exist in a target month, clamp that occurrence to the target month's final day. The original anchor day remains unchanged for later months.
- Year: add `value` calendar years while retaining the anchor month/day where possible. February 29 is observed on February 28 in non-leap years and returns to February 29 in leap years.

Examples for a monthly anchor on January 31:

- January 31
- February 28 (or 29 in a leap year)
- March 31
- April 30
- May 31

The calculation must avoid cumulative drift. For example, February's clamped 28th must not become the anchor for March.

## Task states

The engine evaluates the effective calendar date against the schedule:

- `waiting`: the task's start date is in the future, or a monthly/yearly task has not yet reached its scheduled date in the current calendar month/year.
- `active`: the relevant occurrence has reached its period-start boundary and has not been completed for that occurrence.
- `done`: `last_completed_at` is at or after the start boundary of the relevant occurrence.

For day/week intervals, the relevant occurrence is the latest scheduled date not later than the effective date. It remains active or done until the next scheduled occurrence. For one-month and one-year intervals, preserve the previous calendar behavior: each month/year waits until its due day in that current month/year, then remains active/done until the next calendar month/year begins.

Completing a task records the completion timestamp. It does not change `start_date`, `unit`, or `value`. Returning a completed task clears the completion timestamp, as in the current behavior. Completion in an older occurrence does not mark a newer occurrence done.

## Migration from the existing model

The original migration ran in application code while loading `state_json`. It did not drop or recreate the D1 table. That conversion from separate legacy recurrence types has already been completed in production and is no longer supported by the runtime migration code.

Mappings:

- Daily `{ type: "daily" }` or legacy `period: "daily"` -> periodic, `unit: "day", value: 1`.
- Monthly `{ type: "monthly", day }` or legacy `period: "monthly", schedule.day` -> periodic, `unit: "month", value: 1`.
- Yearly `{ type: "yearly", month, day }` -> periodic, `unit: "year", value: 1`.

For migrated calendar-pattern tasks, the original recurrence pattern must be preserved. Because the old model did not record the task's creation date, migration uses a stable leap-year anchor (year 2000) to encode month/day patterns without changing their recurrence. Daily tasks use a stable daily anchor. The engine must calculate the next occurrence from this anchor and preserve the old task's current due/waiting/done behavior.

The remaining runtime normalizer handles schema v5 records that already use `type: "periodic"`: it infers a missing presentation category, fills missing descriptions with an empty string, removes obsolete top-level `period` and `schedule` properties, and sets `schema_version: 6`. It is idempotent and runs before normal request processing. Non-periodic legacy records are rejected explicitly rather than silently converted. The original mappings above are historical documentation, not supported runtime inputs.

Before deployment, preserve a copy of the existing D1 state. Verify task count, IDs, names, descriptions, completion timestamps, and recurrence patterns before and after migration. No D1 table/schema change is required.

## User creation flow

The user-facing categories are `daily`, `monthly`, `yearly`, and `irregular` (shown as «ежекогдашние»). The first three set the unit and value to day/1, month/1, and year/1. The flexible category asks the user to choose any unit and positive interval. All four use the same periodic engine.

### General date-selection rule

Dates are selected through Telegram buttons, not entered as formatted text. The interface always asks for the largest calendar unit first and then narrows the choice to smaller units:

- Year -> month -> day.
- Month -> day.
- Never ask the user to type a complete date when the value can be selected from buttons.
- After each selection, offer only valid next-level choices for the selected context, while preserving recurrence anchors where the recurrence model requires them.

### Category-specific flow

1. Select a category.
2. Daily tasks use the current effective date automatically; no date prompt is shown.
3. Monthly tasks show buttons for day numbers 1-31. The user selects the desired day; the first start date is the nearest upcoming occurrence of that day. The requested day remains the recurrence anchor even when a particular month is shorter.
4. Yearly tasks first show the 12 month buttons. After the month is selected, show day buttons for that month. The first start date is the nearest upcoming occurrence of the selected month/day. Preserve the selected month/day as the yearly recurrence anchor, including February 29 when the first occurrence must be clamped in a non-leap year.
5. «Ежекогдашние» tasks first show a year selector with 12 consecutive choices beginning with the current effective year (current year through current year + 11). After year selection, show the 12 months; after month selection, show only valid days in that specific month/year. The selected date becomes the start date. Then ask for a unit and positive integer interval.
6. Enter the task name, then either provide a description or select `🚫` to leave it empty.

Monthly and yearly tasks retain their requested calendar anchor separately from the first valid start date. This preserves days 29-31 and February 29 when the first upcoming occurrence must be clamped to a shorter month or a non-leap year. Existing task start dates are not recalculated.

Examples:

- 5 days -> every 5 days
- 3 weeks -> every 21 days
- 2 months -> every 2 calendar months
- 1 year -> every calendar year

The selected start date is the first scheduled occurrence and the permanent anchor. The first occurrence is waiting until its configured period-start boundary.

The description is optional for new tasks. Its prompt provides an icon-only `🚫` button; selecting it creates the task with an empty description. Do not require a special text token to skip the field.

## Architecture

- `domain/recurrence-engine.js`: pure calendar arithmetic and occurrence calculation.
- `domain/recurrence.js`: fixed category presets and shared task-state operations; there is no dynamic strategy registry or legacy-format fallback.
- `application/task-use-cases.js`: creation and recurrence updates through use cases.
- `application/telegram-handlers.js`: date, unit, interval, name, and optional-description prompts.
- `presentation/telegram-ui.js`: recurrence labels and task grouping.
- `infrastructure/storage.js`: state load plus idempotent state migration and persistence.
- `worker.js`: unchanged orchestration role; no recurrence rules belong here.

The shared engine is composed into the periodic strategy. Avoid duplicating date arithmetic in presentation or handlers.

## Delivery sequence

1. Implement pure recurrence-engine functions and focused verification cases.
2. Convert existing recurrence strategies and registry to the unified periodic model.
3. Implement and verify idempotent D1 state migration.
4. Update task labels, sections, sorting, and task detail presentation.
5. Implement the new task creation flow with optional descriptions.
6. Remove obsolete recurrence modules and legacy compatibility paths once stored data is verified.
7. Update README, architecture, development guide, and changelog.
8. Check the Cloudflare build and inspect the deployed Worker version before claiming production behavior.

## Required regression cases

- Fixed UTC offsets, including positive and negative offsets.
- Effective task-day boundary immediately before and after `reset_at`.
- Start date in the future, today, and in the past.
- Day and week intervals across month/year boundaries and leap days.
- Monthly anchor days 28, 29, 30, and 31 across short months.
- Yearly February 29 in leap and non-leap years.
- No cumulative drift after clamped monthly/yearly occurrences.
- Completion and undo-completion, including late completion.
- Completion in a previous occurrence must not complete the current occurrence.
- Existing schema v5 periodic records gain a category and normalize idempotently; unsupported pre-periodic records fail explicitly.
- Migration is idempotent and preserves task IDs, text, descriptions, completion timestamps, and total task count.
- Date-selection UI never asks for a formatted date when buttons can represent the choice.
- Monthly creation offers day buttons 1-31 and stores the chosen anchor day.
- Yearly creation offers 12 month buttons followed by valid day buttons; February includes day 29 so leap-day recurrence can be selected.
- Flexible creation offers exactly 12 consecutive years from the current effective year, then 12 months, then only valid days for the selected year/month.
- Selecting a date through the buttons stores the exact selected calendar date for flexible tasks.
- Typing a date while a button-selection step is active must not create or alter a task.
- Canceling from each date-selection step returns to all tasks and clears the pending date-selection state.
- Existing task dates and recurrence anchors remain unchanged when deploying the new creation flow.
- Reminders include due periodic tasks and exclude waiting/done tasks.
