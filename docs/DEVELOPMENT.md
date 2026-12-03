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

## Automated tests

Run the complete suite with `npm test`. Tests use Node.js's built-in `node:test` runner and require no third-party test framework.

- `tests/time.test.js` - timezone conversion, task-day boundaries, date rollover, and active time windows
- `tests/recurrence.test.js` - daily/monthly state, legacy recurrence data, due-day clamping, and unsupported types
- `tests/task-use-cases.test.js` - task creation, editing, completion toggling, and deletion

When changing recurrence rules, add regression cases for the relevant boundaries before changing production logic. Prefer fixed timestamps over the current clock so tests remain deterministic.

## Interface development

- Do not put screen text or inline keyboards in webhook handlers
- Add screens in `presentation/telegram-ui.js` or a dedicated presentation module
- Pass infrastructure functions through explicit dependencies
- Preserve existing text, `callback_data`, and message order unless the interface itself is the target of the change

## Adding a recurrence type

1. Create a module in `src/domain/task-types/`, for example `yearly.js`.
2. Implement the type contract: `type`, `getState(task, state, date, recurrence)`, and optionally `resetForNewDay(task)`.
3. Register the type in `src/domain/recurrence.js`.
4. Add creation and parameter-editing flows in the application layer.
5. Add the type's presentation in the UI.
6. Check period boundaries: leap years, the last day of a month, timezone behavior, and day changes.
7. Preserve backward compatibility with existing D1 records.

Registering a domain type does not automatically add a user-facing task creation flow.

## Change workflow

1. Read the current code and documentation.
2. Identify affected flows and state fields.
3. Prepare a small implementation plan.
4. Make the change in the appropriate layer.
5. Check syntax and run tests with `npm test`.
6. Check compatibility with existing tasks.
7. Update the README, architecture guide, and changelog.
8. Check the Cloudflare build.
9. Verify production behavior after a successful deployment.

## Regression scenarios

- Webhook: POST method, path, and secret header
- D1 reads and writes
- Daily reset using `reset_at`
- Monthly tasks, including days 29-31
- Completing and undoing task completion
- Creating, editing, and deleting tasks
- Notification interval, active hours, pause, and resume
- No reminders when the task list is empty or outside the active window
- Telegram message updates and cleanup

## Deployment

A push to `main` triggers Cloudflare Workers Builds. Check the build result and Worker version before testing the bot. D1 and secrets remain in Cloudflare.

## Application handlers

Telegram update handlers live in `src/application/telegram-handlers.js`. They are created through `createTelegramHandlers()` and receive Telegram transport, state persistence, and UI functions through a dependency object. `src/worker.js` is responsible for the webhook/Cron entry points and must not contain user-interaction workflows.

## Task use cases

Task operations live in `src/application/task-use-cases.js`. Handlers must not directly mutate task fields or the `state.tasks` array. Creation, renaming, changing a monthly task's day, toggling completion, and deletion must go through use-case functions. User-input validation and screen selection remain in Telegram handlers. Use cases must not depend on the Telegram API or UI.

## Registry-driven recurrence UI

For a recurrence type to appear automatically in task lists and the add menu, register it with `registerRecurrenceType()` and provide `ui.sectionLabel`, `ui.addLabel`, and `ui.creation`. Supported creation flows are `text` (request the task name immediately) and `day_then_text` (select the day of the month first, then request the name). A type may define `sortTasks(tasks, date, state)` for custom sorting. `createTask()` preserves the entire supplied recurrence object so type-specific properties are not lost.
