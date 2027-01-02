# Unified periodic recurrence model

## Naming

User-facing category naming is defined once in [interface conventions](INTERFACE_CONVENTIONS.md).

## Goal

Use one periodic recurrence model for daily, monthly, yearly, and flexible schedules. Every periodic task uses the same domain engine; the selected unit and interval describe how often it becomes due. User-facing categories are creation and presentation presets, not separate calculation strategies.

This document defines the canonical task model and the behavior implemented by the current code. Runtime state migration is not supported.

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
  last_completed_at: null,
  ends_at: null
}
```

- `type` is always `periodic`. `category` is a presentation/creation category: `daily`, `monthly`, `yearly`, or `irregular`; it does not select a different calculation algorithm.
- `start_date` is an ISO calendar date (`YYYY-MM-DD`) in the bot's configured fixed UTC offset. It is the immutable schedule anchor.
- `unit` is one of `day`, `week`, `month`, or `year`.
- `value` is a positive integer.
- Weeks are an exact seven-day multiple. Three weeks means 21 calendar days.
- Months and years are calendar intervals, not approximations in days.
- The recurrence anchor does not move when a task is completed late or early.

The task description remains optional in stored data. New tasks are created with an empty description; users can add or change it from the task detail screen. Existing descriptions remain supported.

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

- `waiting`: the first scheduled occurrence has not reached its period-start boundary.
- `active`: the latest scheduled occurrence has reached its boundary and has not been completed.
- `done`: `last_completed_at` is at or after the boundary of the latest scheduled occurrence.

For all units, the relevant occurrence is the latest scheduled date not later than the effective date. A task remains active or done until the next scheduled occurrence. When the next boundary arrives, a completed task becomes active for the new occurrence; an unfinished task remains active and continues to be reminded. Monthly and yearly tasks therefore do not enter a waiting gap at the start of each month or year.

Completing a task records the completion timestamp. It does not change `start_date`, `unit`, or `value`. Returning a completed task clears the completion timestamp, as in the current behavior. Completion in an older occurrence does not mark a newer occurrence done.

## Ежеразовая задача

Ежеразовые задачи are a separate task type, not a periodic category. They do not store `recurrence`:

```js
{
  id: 42,
  text: "Buy tickets",
  description: "Check the weekend options",
  type: "once",
  created_at: "2026-12-15T00:07:00.000Z",
  start_date: "2027-04-01",
  completed_at: null,
  ends_at: "2027-04-01T02:00:00.000Z"
}
```

`created_at` is assigned automatically when the task is created. `start_date` is the selected activation date in the configured fixed UTC offset. If `start_date` is in the future, the task remains `waiting`, is hidden from category/current lists, and is excluded from reminders until the configured `reset_at` boundary on that date. If `start_date` is today, it is active immediately. A null `completed_at` means active after activation; a timestamp means done. Toggling completion sets or clears that timestamp. Ежеразовые задачи never become due again after completion and are not reset when the effective day changes. They use the same lists, detail screen, editing actions, and reminder interval as periodic tasks.

## Ежегибкая задача\n\nЕжегибкие задачи are a separate non-periodic type. They do not use `recurrence` or the periodic calculation engine:\n\n```js\n{\n  id: 43,\n  text: "Water the plants",\n  description: "",\n  type: "manual",\n  created_at: "2027-01-02T09:00:00.000Z",\n  next_due_at: "2027-02-04",\n  last_completed_at: null,\n  completed_at: null,\n  ends_at: null,\n  notifications_paused_until: null\n}\n```\n\n`next_due_at` is required at creation and is the date of the first appearance. A task is `waiting` before that effective date and `active` on or after it. Waiting manual tasks remain visible in their category so the date can be edited, but are excluded from current tasks and reminders.\n\nWhen an active manual task is marked for completion, the bot asks for a next date or «не повторять». A next date may be today or any future date; past dates are invalid. Selecting a date atomically records `last_completed_at` and replaces `next_due_at`. If the selected date is today, the task becomes active again immediately. The completion timestamp does not independently make a manual task done; `completed_at` is reserved for the final «не повторять» choice.\n\nChoosing «не повторять» sets `completed_at` and `ends_at`; the existing processor removes the task after completion. Leaving the date-selection flow or using `←` does not complete the task. The arrow returns to the previous selection step, and abandoning the flow leaves the task active and unchanged. Editing the name or `next_due_at` from the category detail screen does not mark the task completed; editing the date does not change `last_completed_at`.\n\nAll manual dates use `dayKey()` and `dayStart()` with the configured `reset_at` and fixed `utc_offset`. The selector offers the current effective year and the following eleven years, then valid months and days.\n\n## Stored data

Production records use the canonical periodic structure. Runtime treats missing end fields as null for compatibility. New periodic tasks use `ends_at: null`; one-off tasks use their creation timestamp. Runtime code does not support legacy recurrence formats and does not perform migrations.

## User creation flow

The user-facing periodic categories are `daily`, `monthly`, `yearly`, and `irregular` (shown as «ежекогдашние»). The separate `once` type is shown as «ежеразовые». The separate non-periodic `manual` type is shown as «ежегибкие». The first three set the unit and value to day/1, month/1, and year/1. The flexible category asks the user to choose any unit and positive interval. All four periodic categories use the same periodic engine. Manual tasks do not use it.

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
6. Enter the task name. The task is created immediately with an empty description; users can add or change the description from task details.

Monthly and yearly tasks retain their requested calendar anchor separately from the first valid start date. This preserves days 29-31 and February 29 when the first upcoming occurrence must be clamped to a shorter month or a non-leap year. Existing task start dates are not recalculated.

Examples:

- 5 days -> every 5 days
- 3 weeks -> every 21 days
- 2 months -> every 2 calendar months
- 1 year -> every calendar year

The selected start date is the first scheduled occurrence and the permanent anchor. The first occurrence is waiting until its configured period-start boundary.

Task creation does not ask for a description. New tasks store an empty description and can be given a description later from the task detail screen. Creating a one-off task asks for its name, then offers «сегодня» or «задать дату». The date selector offers the current year and the following six years, then month and valid day buttons. `ends_at` is set to the activation boundary, not the creation timestamp. Existing one-off records without `start_date` retain their immediate-activation behavior. Creating a periodic task leaves `ends_at` null.

## Architecture

- `domain/recurrence-engine.js`: pure calendar arithmetic and occurrence calculation.
- `domain/recurrence.js`: fixed category presets and shared task-state operations; there is no dynamic strategy registry or legacy-format fallback.
- `application/telegram-handlers.js`: composition root that assembles the message and callback handlers and shared dependencies.
- `application/telegram-message-handler.js`: incoming text messages and slash-command routing.
- `application/telegram-callback-handler.js`: inline-keyboard callback routing.
- `application/task-creation-flow.js`: task creation, including date, unit, interval, and name prompts.
- `application/task-end-flow.js`: task deadline selection and time input.
- `application/settings-flow.js`: settings conversations and notification preferences.
- `application/task-use-cases.js`: task creation and updates through application use cases.
- `presentation/telegram-ui.js`: recurrence labels and task grouping.
- `infrastructure/storage.js`: D1 state loading/saving and configuration-default merging; it does not perform schema migrations.
- `worker.js`: Cloudflare request/scheduled entry point and orchestration; no recurrence rules belong here.

The shared engine is composed into the periodic task logic. Avoid duplicating date arithmetic in presentation or handlers.

## Maintenance and data compatibility

- Keep calendar arithmetic in `domain/recurrence-engine.js`; do not add category-specific date calculation.
- Preserve the canonical persisted task structure when changing recurrence behavior.
- Runtime code reads canonical records and merges configuration defaults; it does not convert retired task formats or perform schema migrations.
- If a future change genuinely requires a persisted-format migration, treat it as a separate data-change task: inspect all readers and writers, define backup and recovery, and obtain explicit authorization before changing production data.
- Keep this model, the implementation, and the development documentation aligned when behavior changes.

## Required regression cases

- Fixed UTC offsets, including positive and negative offsets.
- Effective task-day boundary immediately before and after `reset_at`.
- Start date in the future, today, and in the past.
- One-off tasks created for today are immediately active; future one-off tasks stay hidden and are excluded from reminders until the configured period-start boundary.
- One-off date selection offers the current year and next six years, future months/days only, and rejects invalid or past dates.\n- Manual creation requires a first date; it offers the current effective year and following eleven years, and rejects invalid or past dates.\n- Manual completion offers «назначить следующую дату» or «не повторять»; completion is not persisted until one is selected.\n- Manual next-date selection allows today and future dates, never past dates; choosing today makes the task active immediately.\n- Manual back navigation returns one selection level at a time and never completes the task.\n- Abandoning manual completion date selection leaves the task active and unchanged.\n- Manual task next-date editing changes only `next_due_at`; it does not change `last_completed_at`.\n- Waiting manual tasks remain in their category list for editing but are excluded from current tasks and reminders.\n- «Не повторять» makes a manual task final and eligible for the existing completed-task cleanup.
- Completing a scheduled one-off task removes it on the next scheduled processor run after its activation boundary.
- Day and week intervals across month/year boundaries and leap days.
- Monthly anchor days 28, 29, 30, and 31 across short months.
- Yearly February 29 in leap and non-leap years.
- No cumulative drift after clamped monthly/yearly occurrences.
- Completion and undo-completion, including late completion.
- Completion in a previous occurrence must not complete the current occurrence.
- Canonical periodic records retain their IDs, names, descriptions, completion timestamps, and recurrence anchors when unrelated state or UI behavior changes.
- Retired pre-periodic task formats are not silently converted at runtime.
- Date-selection UI never asks for a formatted date when buttons can represent the choice.
- Monthly creation offers day buttons 1-31 and stores the chosen anchor day.
- Yearly creation offers 12 month buttons followed by valid day buttons; February includes day 29 so leap-day recurrence can be selected.
- Flexible creation offers exactly 12 consecutive years from the current effective year, then 12 months, then only valid days for the selected year/month.
- Selecting a date through the buttons stores the exact selected calendar date for flexible tasks.
- Typing a date while a button-selection step is active must not create or alter a task.
- Every task category creates the task immediately after name entry with an empty description; creation never prompts for a description.
- Task descriptions can be added or changed from task details.
- Canceling from each date-selection step returns to the originating category and clears the pending date-selection state.
- Existing task dates and recurrence anchors remain unchanged when deploying the new creation flow.
- Reminders include due periodic tasks and exclude waiting/done tasks.


## Per-task notification pause

A task may store `notifications_paused_until` as `null`, an ISO timestamp, or `"forever"`. Missing values in existing task records mean no pause. Pausing affects notification eligibility only; it does not change task completion, recurrence dates, or the periodic schedule anchor.

A temporary pause lasts until the next effective-day boundary, calculated from `reset_at` and `utc_offset`. A permanent pause remains until the user resumes notifications and requires explicit confirmation. Paused tasks are omitted from current-task and reminder lists, but remain in their category list so the user can open the task and resume notifications. When a temporary pause expires, the task returns to the normal reminder cadence; Cron still runs every 15 minutes and the shared reminder interval and time window continue to apply.


The shared pause menu also offers «до конца недели». This lasts until the next Monday boundary at the configured period-start time, based on the effective day and fixed UTC offset. For a Monday after its reset time, the next boundary is the following Monday. Temporary global pauses use `paused_until`; temporary task pauses use `notifications_paused_until`. Both deadlines are absolute ISO timestamps and expire without changing recurrence dates.


Task details show the next eligible notification date and time, accounting for the next recurrence occurrence, pause deadlines, reminder interval, configured notification hours, and the worker's 15-minute Cron schedule. A permanent pause or a completed one-off task has no scheduled next notification and displays «нет». Task details do not show separate paused/unpaused status text.

## Task end dates

Every task may contain `ends_at`: an ISO 8601 timestamp or `null`. Missing values in older state are treated as `null`. New periodic tasks start with `ends_at: null`; new one-off tasks set it to their creation timestamp. Users can edit a deadline from a task detail opened in a category list (not from the current-task view); the date is selected with buttons and the local time is entered as `HH:MM` in the configured fixed UTC offset.

A periodic occurrence becomes eligible only when its period-start boundary is at or before `ends_at`. Once the timestamp passes, the recurrence is frozen at the last eligible occurrence. An unfinished final occurrence stays active and continues through the regular reminder cadence until completed. A completed final occurrence is removed by the next scheduled processor run. A task with no eligible occurrence before its end is also removed then. One-off tasks are created active with `ends_at` equal to `created_at`. They appear in current tasks immediately, remain there after the timestamp until completed, and are removed by the next scheduled processor run after completion.

The processor removes eligible expired tasks before sending reminders. It does not delete an unfinished task. The 15-minute Cron cadence means cleanup happens on the first scheduled run after the deadline and any required completion.
