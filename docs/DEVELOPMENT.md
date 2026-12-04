# Development guide

## Core principle

Preserve working behavior and make internal changes in small, verifiable steps. Domain logic must not depend on the Telegram API or D1.

## Critical constraints

1. Do not delete or recreate the D1 database, the `bot_state` table, or the record with `id = 1`.
2. Do not change the `state_json` format without inspecting current data and preparing a backward-compatibility plan.
3. Do not rename the `BOT_TOKEN`, `CHAT_ID`, `WEBHOOK_SECRET`, or `DB` bindings without a separate plan.
4. Never commit tokens or secrets to GitHub.
5. Do not change the `*/15 * * * *` Cron schedule, webhook URL, or timezone without a concrete need.
6. Do not combine large business-logic, interface, and infrastructure changes into one change.
7. Do not put new recurrence-type rules in the shared webhook handler.

## Module boundaries

- `domain/` - task and recurrence rules; no Telegram, D1, or network calls
- `domain/task-types/` - individual recurrence strategies
- `presentation/` - Telegram UI and formatting; must not contain task lifecycle rules or access D1 directly
- `infrastructure/` - external systems, including D1 and the Telegram Bot API
- `utils/` - shared utilities without business workflows
- `config/` - configuration and default values
- `worker.js` - entry points and time-based orchestration only; keep it small

## Verification policy

Automated tests are not currently being written or maintained. Verify changes through focused code review, syntax/build checks, and safe runtime checks where practical. Pay particular attention to the regression scenarios listed below.

## Interface development

- Do not put screen text or inline keyboards in webhook handlers
- Add screens in `presentation/telegram-ui.js` or a dedicated presentation module
- Pass infrastructure functions through explicit dependencies
- Preserve existing text, `callback_data`, and message order unless the interface itself is the target of the change

## Task display rules

Task status markers and recurrence date prefixes are separate parts of a task label.

| Task state | Status marker |
| --- | --- |
| `active` | none |
| `waiting` | `◷` |
| `done` | `✓` |

Recurrence prefixes are independent of status:

- Daily: no prefix
- Monthly: `day:` (for example, `20:`)
- Yearly: `month.day:` (for example, `12.20:`)

The list and detail screens must use the shared `formatTaskLabel()` formatter from `presentation/telegram-ui.js`. Do not rebuild status markers or recurrence prefixes separately in application handlers or screen code. Action buttons such as `✓ готово` and `↶ вернуть` are controls, not status labels.

Any change to task presentation must check all three states (`active`, `waiting`, and `done`) in both list and detail views, as well as daily, monthly, and yearly recurrence prefixes. Do not change one state without checking the others.

Focused manual regression checklist:

- Active task: no status marker
- Waiting task: `◷` marker
- Done task: `✓` marker
- Monthly and yearly date prefixes remain visible and unchanged
- The same task has the same label in its list and detail screen
- Ready/return action buttons still work

## Adding a recurrence type

Follow the dedicated [Adding a recurrence type](ADDING_RECURRENCE_TYPES.md) guide before implementing a new type. It documents the domain contract, registry, creation flow, presentation integration, reminder behavior, data compatibility, and verification checklist.

Registering a domain type does not automatically add a user-facing task creation flow.

## Change workflow

1. Read the current code and documentation.
2. Identify affected flows and state fields.
3. Prepare a small implementation plan.
4. Make the change in the appropriate layer.
5. Review the changed code and run available syntax/build checks; do not add automated tests for now.
6. Check compatibility with existing tasks.
7. Update the README, architecture guide, and changelog.
8. Check the Cloudflare build.
9. Verify production behavior after a successful deployment.

## Regression scenarios

- Webhook: POST method, path, and secret header
- D1 reads and writes
- Shared period boundary using `reset_at` for daily, monthly, and yearly tasks, including timestamps immediately before and after the boundary
- Monthly tasks, including days 29-31 and shorter-month fallback, becoming due at the configured period start time
- Yearly tasks, including year boundaries and February 29 in leap and non-leap years, becoming due at the configured period start time
- Completing and undoing task completion
- Creating tasks with and without descriptions; editing and clearing descriptions; opening task details from current/all task lists; marking tasks ready and returning them
- Notification interval, active hours, period start time, UTC offset, pause, and resume
- No reminders when the task list is empty or outside the active window
- UTC offset parsing, including positive, negative, fractional-hour, and invalid values
- Telegram message updates and cleanup

## Deployment

A push to `main` triggers Cloudflare Workers Builds. Check the build result and Worker version before testing the bot. D1 and secrets remain in Cloudflare.

## Application handlers

Telegram update handlers live in `src/application/telegram-handlers.js`. They are created through `createTelegramHandlers()` and receive Telegram transport, state persistence, and UI functions through a dependency object. `src/worker.js` is responsible for the webhook/Cron entry points and must not contain user-interaction workflows.

## Task use cases

Task operations live in `src/application/task-use-cases.js`. Handlers must not directly mutate task fields or the `state.tasks` array. Creation, renaming, description updates, changing a monthly task's day or a yearly task's date, toggling completion, and deletion must go through use-case functions. User-input validation and screen selection remain in Telegram handlers. Use cases must not depend on the Telegram API or UI.

## Registry-driven recurrence UI

For a recurrence type to appear automatically in task lists and the add menu, register it with `registerRecurrenceType()` and provide `ui.sectionLabel`, `ui.addLabel`, and `ui.creation`. Supported creation flows are `text` (request the task name immediately) and `day_then_text` (select the day of the month first, then request the name), and `month_day_then_text` (select the month, then the day, then request the name). A type may define `sortTasks(tasks, date, state)` for custom sorting. `createTask()` preserves the entire supplied recurrence object so type-specific properties are not lost.
