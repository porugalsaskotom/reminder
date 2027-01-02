# reminder architecture

## Shared standards

Follow the project-specific [architecture standards](../project-workflow/architecture.md) and the linked shared Project Standards document.

## Overview

Telegram sends updates to the Cloudflare Worker webhook. The Worker uses the domain model, calls presentation modules to build the interface, reads and writes state in D1, and calls the Telegram Bot API. Cron triggers reminder processing.

## Source structure

```text
src/
├── worker.js
├── config/default-state.js
├── domain/
│   ├── recurrence-engine.js
│   └── recurrence.js
├── application/
│   ├── telegram-handlers.js
│   ├── telegram-callback-handler.js
│   ├── telegram-message-handler.js
│   ├── task-creation-flow.js
│   ├── task-end-flow.js
│   ├── settings-flow.js
│   └── task-use-cases.js
├── presentation/
│   ├── copy.js
│   └── telegram-ui.js
├── infrastructure/
│   ├── storage.js
│   └── telegram.js
└── utils/time.js
```

## Telegram task navigation

The command menu order is `/current`, `/new`, `/one_off`, `/daily`, `/monthly`, `/yearly`, `/irregular`, `/manual`, and `/settings`. Category command identifiers do not use a `_tasks` suffix. The `/new` flow presents all creatable task types from the canonical `getTaskTypes()` definitions, then delegates to the selected type's existing creation flow. Category screens list only their own tasks, use the category label as the list heading, and place the add button as the final row of the same list keyboard, including for empty lists. The current-task list uses the same final-row pattern; its add button opens task-type selection. Back navigation remains a separate actions message. The «все задачи» screen lists fixed task types and is not an addable user-managed list. Old `*_tasks` command names remain accepted as aliases but are not shown in the menu.

## Layers

### Entry point - worker.js

Contains Cloudflare handlers (`fetch`, `scheduled`), state loading and saving, and application orchestration. Telegram interaction flows belong in the application layer. The Worker does not contain recurrence rules.

### Domain - domain/

- `recurrence-engine.js` - pure calendar arithmetic, occurrence calculation, and periodic task-state rules
- `recurrence.js` - fixed task-type definitions and shared task-state operations

The recurrence engine is used only by periodic tasks. Ежеразовые tasks use `start_date` and `completed_at`; ежегибкие tasks use `next_due_at`, `last_completed_at`, and a final `completed_at` when the user chooses not to repeat. Neither is part of the periodic recurrence engine. The project does not use class inheritance.

### Periodic recurrence model

Periodic tasks store a periodic recurrence and one of the four known categories:

```js
recurrence: {
  type: "periodic",
  category: "irregular",
  start_date: "2026-12-05",
  unit: "week",
  value: 3
}
```

- `start_date` is the immutable schedule anchor in `YYYY-MM-DD` format.
- `unit` is `day`, `week`, `month`, or `year`.
- `value` is a positive integer.
- Weeks are exact seven-day multiples.
- Months and years use calendar arithmetic and clamp an occurrence to the last valid day when necessary. The original anchor is retained, so clamping never causes cumulative drift.

All due dates use `dayKey(date, reset_at, utc_offset)` and `dayStart(date, utc_offset, reset_at)`. A scheduled date begins at the configured period-start time, not midnight. The UTC offset is fixed and does not infer daylight-saving transitions.

All recurrence units use the latest scheduled occurrence at or before the current effective date. A task stays active until completed and stays done until the next scheduled boundary, including monthly and yearly tasks between calendar due dates. Monthly day 29-31 and yearly February 29 retain the shorter-period fallback.

### Application - application/

- `telegram-handlers.js` - composition root that assembles the Telegram handlers and shared dependencies
- `telegram-message-handler.js` - routes incoming text messages and slash commands
- `telegram-callback-handler.js` - routes callback queries from inline keyboard buttons
- `task-creation-flow.js` - handles periodic and one-off task creation, including category, recurrence, date, and name selection
- `manual-task-flow.js` - handles manual task creation dates, completion follow-up dates, cancellation, and next-date editing
- `task-end-flow.js` - handles task deadline date selection and local time input
- `settings-flow.js` - handles settings conversations and notification preferences
- `task-use-cases.js` - task creation, renaming, description updates, recurrence updates, completion, and deletion

Ежеразовые задачи bypass recurrence selection and use the same name flow as periodic tasks. They are created with an empty description, which can be added or changed from task details. Their creation timestamp is recorded automatically. They use the same task detail UI and completion toggle as periodic tasks, but never reset at the period boundary.

Ежегибкие tasks require a first appearance date at creation. After an active task is marked for completion, `manual-task-flow.js` requires either a next date or «не повторять». Selecting a date atomically records `last_completed_at` and `next_due_at`; the next date may be today or later. The back arrow cancels the entire pending operation and restores the originating screen without completing the task. Category lists retain waiting manual tasks so their next date can be edited, while current tasks and reminders exclude them.

Periodic task creation is category-specific and all date choices use Telegram buttons: daily uses the current effective date automatically; monthly selects a day number; yearly selects month then day; «ежекогдашние» selects year (current effective year through +11), then month, then a valid day, followed by unit and interval amount. Do not ask users to type a formatted date when it can be selected. Monthly/yearly recurrence records retain the requested anchor day (and month for yearly schedules) separately so clamped first occurrences do not cause schedule drift. After any required date and recurrence choices, the flow asks for a name and creates the task with an empty description. Users can add or change a description from task details.

### Presentation - presentation/

- `copy.js` - the single source of user-facing interface text
- `telegram-ui.js` - screen rendering, inline keyboards, message management, recurrence labels, and shared task formatting

### Infrastructure - infrastructure/

- `storage.js` - D1 state loading/saving; merges configuration defaults without transforming task records
- `telegram.js` - Telegram Bot API transport

### Utils - utils/

- `time.js` - fixed UTC-offset parsing, effective local day keys, time windows, and formatting

## Telegram webhook idempotency

Every Telegram webhook update is claimed in the `telegram_updates` D1 table using its `update_id` as the primary key. The claim is atomic, so duplicate deliveries cannot both start processing. Successfully handled updates are retained for 30 days; older records are pruned during subsequent claims. Failed handlers release their claim so Telegram can retry. A processing claim can be reclaimed after five minutes if a Worker execution disappears before it can release or complete the claim. This remains at-least-once recovery with duplicate suppression, not a distributed exactly-once transaction across D1 and Telegram.

Webhook updates and Cron both read and write the same `bot_state` row, so they also acquire a shared lease in `bot_state_lock` before processing or loading state. The single-row lock is acquired atomically and released only by its current token. A busy webhook receives a retryable response; a busy Cron invocation skips that tick. The 20-minute lease exceeds Cron's 15-minute maximum duration and allows recovery after a terminated invocation. Every state save renews and checks lock ownership in D1, preventing an expired handler from overwriting a newer owner's state. External Telegram effects can still be repeated if an invocation is interrupted after sending a request but before completing its update claim.

The additive schemas are defined in `migrations/0001_telegram_updates.sql` and `migrations/0002_bot_state_lock.sql`. They add update tracking and the singleton lock table without changing `bot_state` or `state_json`.

## Stored data

Production `state_json` already uses the canonical periodic task structure. Runtime code does not support legacy recurrence formats and does not run state-format migrations. If an old backup ever needs to be restored, convert it deliberately outside the normal request path and verify it before replacing production state.

## Production infrastructure

Bindings:

- `BOT_TOKEN` - Telegram bot secret
- `CHAT_ID` - target chat
- `WEBHOOK_SECRET` - webhook verification secret
- `DB` - D1 database

Default UTC offset: `+04:00`. Cron: `*/15 * * * *`. Secrets must never be committed to GitHub.


## Per-task notification pauses

Each task may store `ends_at` as an ISO 8601 timestamp or `null` for no deadline. Existing records without the field are treated as indefinite. New periodic tasks store `ends_at: null`; new one-off tasks set it to `created_at`. A task detail opened from a category list supports setting and clearing a deadline; the current-task view does not offer deadline editing.

Each task may store `notifications_paused_until`: `null` when unpaused, an ISO timestamp for a temporary pause, or `"forever"` for a permanent pause. Existing records without the field are treated as unpaused, so no D1 schema migration or record rewrite is needed.

The shared pause-options keyboard is used by global settings and task details. Both offer the same temporary and permanent choices. Permanent pause for one task asks for confirmation. A temporary task pause ends at the next effective-day boundary calculated with the configured `reset_at` and fixed `utc_offset`.

The shared pending-task selector excludes paused tasks. This removes them from the current-task list and reminder messages while leaving them visible in their category list, where the pause marker and task detail provide a path to resume them. Pausing one task does not change its recurrence anchor or the global reminder cadence. Once its pause expires, it is eligible on the next normal reminder run.


## Weekly notification pause

The shared pause menu offers «до конца недели» for global and per-task pauses. It ends at the next Monday effective-day boundary, calculated from the current effective date, `reset_at`, and fixed `utc_offset`. A global pause stores this deadline in `paused_until`; it is not cleared when the effective day changes. A task pause stores the same ISO deadline in `notifications_paused_until`. The worker suppresses notifications until the deadline, then the normal 15-minute Cron and reminder interval resume.


## Next notification in task details

Task details show the next eligible notification date and time in the configured UTC offset. The estimate accounts for the next task occurrence, temporary task/global pauses, the shared reminder interval, the configured notification window, and the 15-minute Cron cadence. Do not render separate paused/unpaused text in task details; render «нет» when there is no future notification.

## Task end dates

Every task may contain `ends_at`: an ISO 8601 timestamp or `null`. Missing values in older state are treated as `null`. New periodic tasks use `ends_at: null`; new one-off tasks set it to their creation timestamp. Users can edit a deadline from a task detail opened in a category list (not from the current-task view); the date is selected with buttons and the local time is entered as `HH:MM` in the configured fixed UTC offset.

A periodic occurrence becomes eligible only when its period-start boundary is at or before `ends_at`. Once the timestamp passes, the recurrence is frozen at the last eligible occurrence. An unfinished final occurrence stays active and continues through the regular reminder cadence until completed. A completed final occurrence is removed by the next scheduled processor run. A task with no eligible occurrence before its end is also removed then. New one-off tasks set `ends_at` to their creation timestamp. They appear in current tasks immediately and remain active after that timestamp until completed; the next scheduled processor run after completion removes them.

The processor removes eligible expired tasks before sending reminders. It does not delete an unfinished task. The 15-minute Cron cadence means cleanup happens on the first scheduled run after the deadline and any required completion.
