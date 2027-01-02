# Development reference

This document records implementation-specific contracts for reminder. Follow the shared [Development workflow](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/development.md) and the repository-specific [development standards](../project-workflow/development.md) for the general workflow, Git, verification, and delivery policies.

## Critical implementation constraints

- Do not delete or recreate the D1 database, the `bot_state` table, or the record with `id = 1`
- Before an explicitly requested state-normalization or data-format change, prepare a backup and recovery plan for the existing `state_json`
- Do not rename the `BOT_TOKEN`, `CHAT_ID`, `WEBHOOK_SECRET`, or `DB` bindings
- Do not change the `*/15 * * * *` Cron schedule or webhook URL without a concrete need and explicit authorization
- Keep recurrence rules out of webhook handlers and `worker.js`; one-off task state is handled in the domain/use-case layers and never resets at the period boundary

## Module boundaries

- `domain/recurrence-engine.js` - pure periodic date arithmetic and task-state rules
- `domain/recurrence.js` - fixed task-type definitions and shared task-state operations
- `application/telegram-handlers.js` - shared Telegram flow helpers and handler composition
- `application/telegram-callback-handler.js` - callback-query routing and actions
- `application/telegram-message-handler.js` - slash-command routing, prompts, and text-input handling
- `application/task-creation-flow.js` - periodic and one-off task creation, recurrence setup, and date-selection flow
- `application/manual-task-flow.js` - manual task creation, completion follow-up, cancellation, and next-date editing
- `application/task-end-flow.js` - task end-date selection and time input
- `application/settings-flow.js` - notification settings, pause/resume, and settings input validation
- `application/task-use-cases.js` - task mutations
- `application/` - other application use cases
- `presentation/` - Telegram screens and formatting
- `infrastructure/` - D1 and Telegram API
- `utils/time.js` - shared timezone and effective-day functions

## Effective-day reset and reminders

`worker.js` must use one `resetEffectiveDay()` helper from both webhook and Cron paths. A change of effective day updates `current_day` and clears only `last_reminder_at` and `paused_day`.

- The effective day is calculated with `dayKey(date, reset_at, utc_offset)`; do not use UTC midnight.
- One-off task completion is permanent and is never reset at the day boundary. Manual tasks become waiting before `next_due_at`, active on or after it, and final done only when `completed_at` is set by «не повторять». A new one-off task sets `ends_at` to its `created_at`; the task remains active after that timestamp until completed, then the scheduled processor removes it. New periodic tasks use `ends_at: null`.
- Cron remains on the existing 15-minute schedule. Reminder eligibility requires enabled notifications, no active global pause (`paused_day` or an unexpired `paused_until`), at least one active task whose individual notifications are not paused, and being inside the configured time window.
- A task's `notifications_paused_until` is `null`, an ISO timestamp, or `"forever"`. Old task records without this field are unpaused. A temporary task pause expires at the next effective-day boundary, using `reset_at` and `utc_offset`; a permanent task pause requires confirmation and can be cleared from task details.
- Global and per-task pause menus also offer «до конца недели». The deadline is the next Monday boundary at `reset_at` in the configured fixed `utc_offset`, stored as an ISO timestamp. Global `paused_until` is not cleared by effective-day rollover; the processor resumes notifications once the deadline is reached.
- The reminder interval is measured from `last_reminder_at`. A missing or invalid timestamp is treated as no previous reminder, not as a reason to suppress reminders indefinitely.
- Keep the existing pause semantics: pause-until-tomorrow is tied to the current effective day. Pausing or resuming global notifications does not reset `last_reminder_at`; the configured reminder interval remains measured from the most recent notification.
- Do not change the Cron schedule or rewrite existing persisted task data without an explicitly agreed behavior change. Additive pause deadline fields remain compatible with existing state records.
## Telegram handler boundaries

`createTelegramHandlers()` composes two separate entry points: callback-query handling and text-message handling. Keep Telegram callback routing in `telegram-callback-handler.js` and message/command/input routing in `telegram-message-handler.js`. Shared flow helpers and dependencies are assembled in `telegram-handlers.js`. Task creation and recurrence/date selection are encapsulated in `task-creation-flow.js`; notification settings, pause/resume, and settings input validation are encapsulated in `settings-flow.js`. Callback and message handlers delegate the corresponding events to these flow modules. Message commands are routed through a single command-to-screen map before pending text-input flows are handled. The public command menu uses `/current`, `/new`, `/one_off`, `/daily`, `/monthly`, `/yearly`, `/irregular`, `/manual`, and `/settings`; legacy `*_tasks` command identifiers may remain hidden aliases. `/new` obtains its type choices from `getTaskTypes()` and delegates to the existing category-specific creation flow. Preserve callback identifiers and existing flow semantics when moving code between these modules.

## Pending interaction state

Only one Telegram interaction flow may be active at a time. `pending_action` identifies that flow; its temporary values (`pending_recurrence`, `pending_task_type`, `pending_task_text`, date selections, `pending_end_date`, `editing_task_id`, `return_view`, and `return_category`, `manual_flow_task_id`, `manual_flow_mode`, and `manual_flow_origin`) belong to it. Presentation state also records `flow_message_id`, the originating message content/keyboard, and any separate screen-message id so the same Telegram message can be reused and restored on cancellation without orphaning the category actions screen.

- Every creation or editing flow edits its originating Telegram message at each step. The flow must not leave the old screen in place and send a second prompt message.
- Every unsaved flow step has a persistent `←` callback that cancels the entire operation, clears temporary values, and restores the originating screen. It never means “previous form step”.
- Ordinary navigation callbacks remain separate from flow cancellation.
- Use `clearPendingFlow()` when navigation leaves the active flow, including navigation to the current-task list, settings, a task category, or another task detail.
- Successful completion clears temporary flow values and replaces the flow message with the refreshed destination screen.
- Invalid input keeps the flow active and repeats its prompt in the same message.
- A navigation command or callback must never leave a stale `pending_action` that can consume the user's next unrelated message.
- The presentation metadata lives in the flexible `state_json` record and does not require a D1 schema migration.

## Periodic recurrence contract

Periodic tasks use `recurrence: { type: "periodic", start_date, unit, value }`. ежеразовые задачи use `type: "once"`, `created_at`, and nullable `completed_at`, with no recurrence field.

- `start_date` is immutable and anchors every occurrence
- `unit` is `day`, `week`, `month`, or `year`
- `value` is a positive integer
- Weeks are exact multiples of seven days
- Months and years use calendar arithmetic. Clamp invalid target dates to the final day of the target month, but always calculate from the original anchor to prevent cumulative drift
- Use `dayKey()` and `dayStart()` with the configured `reset_at` and `utc_offset`; never use UTC midnight as the task boundary

New task creation is category-specific and date selection is button-based: daily starts on the current effective date; monthly selects a day (1-31); yearly selects month then day; «ежекогдашние» selects year (current effective year through +11), then month, then a valid day, followed by unit and interval. Never ask users to type a formatted date when the date can be selected from buttons. Monthly/yearly schedules preserve their requested anchor day separately from a potentially clamped first start date. Every new task requires a name. Create it immediately after name entry with an empty description; users can add or change the description from task details. Do not prompt for a description during creation. See [INTERFACE_CONVENTIONS.md](INTERFACE_CONVENTIONS.md).

## Telegram task navigation

Keep the command menu split into current tasks, one command for each task category, and settings. Use the snake_case command names `one_off_tasks`, `daily_tasks`, `monthly_tasks`, `yearly_tasks`, and `irregular_tasks`; these command identifiers remain technical, while their visible descriptions follow [Interface conventions](INTERFACE_CONVENTIONS.md). Each category view must filter strictly to its own type and use that category's visible name as the list heading. Apply the shared Telegram bot interface standard: place a single icon-only ➕ as the final row of the same list keyboard, including when the list is empty. Keep back navigation in a separate actions message. The current-task list also ends with one ➕, which opens the existing task-type selection flow. Do not reintroduce the retired `/all_tasks` command.

Task detail screens show and edit the task deadline. A missing or null `ends_at` means «бессрочно»; the deadline is chosen using date buttons and local `HH:MM` input from a task detail opened in its category list. The current-task view does not offer deadline editing. Task detail screens show «следующее уведомление» with the next eligible local date and time. Calculate it from the task's next occurrence, task/global pause deadline, reminder interval, configured notification window, and 15-minute Cron cadence. Do not show a separate paused/unpaused status in task details; use «нет» when no future notification is scheduled.

## Task display rules

Task status markers and recurrence labels are separate:

| State | Marker |
| --- | --- |
| `active` | none |
| `waiting` | `◷` |
| `done` | `✓` |

The shared `formatTaskLabel()` function has a minimal mode for the current-task list and reminder messages; it returns only the task name, with no type, schedule, status, or pause marker. In category lists and task details, use its full mode. In category lists, daily tasks have no recurrence prefix, monthly tasks show the zero-padded day as `DD`, yearly tasks show zero-padded month and day as `MM.DD`, and flexible intervals use `раз в N ...` wording (for example, `раз в 2 дня`, `раз в 12 недель`, `раз в 4 года`). A due task that remains incomplete stays active across later recurrence boundaries; a completed task stays done until the next boundary, including monthly/yearly repeats.

## Telegram webhook idempotency

- Every webhook update must be claimed by `update_id` in `telegram_updates` before application handlers run
- Keep claim acquisition atomic and scoped by a unique claim token; only the current claimant may complete or release it
- Retain completed update IDs for 30 days and allow stale processing claims to be reclaimed after the five-minute lease
- A duplicate of a completed update is acknowledged; a duplicate that is still processing must receive a retryable non-2xx response so Telegram does not acknowledge work that may still fail
- On handler errors, release the claim when possible and rethrow so Telegram can retry; if release fails, lease expiry provides recovery
- Keep the schema additive: do not alter `bot_state` or `state_json` for webhook deduplication
- The claim lifecycle cannot make D1 writes and Telegram API effects one distributed transaction; preserve and document the narrow replay window after a crash
- Acquire the shared `bot_state_lock` before claiming a webhook update or loading state; the webhook and Cron paths must hold it through all state saves and release it with the owner token
- If the lock is busy, return a retryable non-2xx webhook response; a busy Cron invocation may skip its current tick
- State writes must renew and verify the current lock token in D1; never let an expired owner overwrite the current owner's state
- Keep the 20-minute lock lease longer than Cron's 15-minute invocation limit; the lease permits recovery after an interrupted invocation
- Apply schema changes from the checked-in SQL migration before deploying code that depends on them

## Stored-data safety

- `loadState()` must fail closed when `state_json` is not a JSON object containing a `tasks` array; never merge defaults over a malformed top-level value and risk replacing existing task data with an empty list
- Keep production tasks in the canonical periodic format
- Never rewrite or reset production records as part of an ordinary code change
- If an old backup must be restored, convert and verify it as a separate, deliberate operation before replacing production state

## Recurrence extension

The application has one periodic calculation engine and a fixed set of four category presets. To add a unit or calculation behavior, extend the shared engine and validation, then update the recurrence specification and regression checklist. Do not reintroduce separate daily/monthly/yearly strategies or a dynamic strategy registry.

## Task end dates

Every task may contain `ends_at`: an ISO 8601 timestamp or `null`. Missing values in older state are treated as `null`. New periodic tasks use `ends_at: null`; new one-off tasks set it to their creation timestamp. Users can edit a deadline from a task detail opened in a category list (not from the current-task view); the date is selected with buttons and the local time is entered as `HH:MM` in the configured fixed UTC offset.

A periodic occurrence becomes eligible only when its period-start boundary is at or before `ends_at`. Once the timestamp passes, the recurrence is frozen at the last eligible occurrence. An unfinished final occurrence stays active and continues through the regular reminder cadence until completed. A completed final occurrence is removed by the next scheduled processor run. A task with no eligible occurrence before its end is also removed then. New one-off tasks set `ends_at` to `created_at`. They appear in current tasks immediately, remain active after that timestamp until completed, and are removed by the next scheduled processor run after completion.

The processor removes eligible expired tasks before sending reminders. It does not delete an unfinished task. The 15-minute Cron cadence means cleanup happens on the first scheduled run after the deadline and any required completion.

## Production deployment

Cloudflare Workers Builds is connected to `porugalsaskotom/reminder`, watches the `main` branch, and has automatic builds enabled. Push commits directly to GitHub `main`; Cloudflare then builds and deploys the production Worker with `npx wrangler deploy`. There is no separate push through the Cloudflare dashboard or Dash Quest, and this path does not use GitHub Actions. Do not run a manual deploy during ordinary development.

The repository connection and build/deploy commands are configured in Cloudflare Workers Builds. `wrangler.toml` defines the Worker runtime configuration, D1 binding, and Cron schedule.


## Manual task contract

- A manual task is created only after its required first `next_due_at` date is selected.
- The date selector uses the configured effective date and fixed UTC offset; the current effective date and future dates are valid, past dates are not.
- Marking an active manual task for completion opens a required choice: select the next date or «не повторять». Do not persist completion while the date choice is pending.
- Selecting a next date updates `last_completed_at` and `next_due_at` together in one state mutation. Choosing today makes the task active again immediately.
- «Не повторять» sets `completed_at` and `ends_at`; the existing processor cleanup removes it after completion.
- Back navigation clears or restores only temporary flow state; abandoning the selection leaves the task active and unchanged.
- Manual tasks remain visible in their category while waiting so their next date can be edited. They are excluded from current tasks and reminders until due.
- Editing `next_due_at` never changes `last_completed_at`.
