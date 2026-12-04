# reminder

A Telegram bot for recurring tasks and reminders.

## Purpose

The bot displays tasks, lets users mark them as completed, manage recurrence, and configure the notification interval, active hours, period start time, and UTC offset.

## Infrastructure

- **Runtime:** Cloudflare Workers
- **Storage:** Cloudflare D1, `bot_state` table, `state_json` field
- **Integration:** Telegram Bot API via webhook
- **Default UTC offset:** `+04:00`
- **Cron:** `*/15 * * * *`
- **Entry point:** `src/worker.js`

The UTC offset is configured manually in the bot settings using `+чч:мм` or `-чч:мм`. It is a fixed offset and does not automatically adjust for daylight saving time.

The `BOT_TOKEN`, `CHAT_ID`, and `WEBHOOK_SECRET` secrets are configured in Cloudflare and must not be stored in the repository.

## Source structure

- `src/worker.js` - Cloudflare entry points and application orchestration
- `src/application/` - Telegram command, callback, and user-flow handling
- `src/config/` - Initial state and configuration
- `src/domain/` - Task model and recurrence rules
- `src/domain/task-types/` - Recurrence implementations and their UI registration metadata
- `src/presentation/` - Screen text, keyboards, and state presentation; shared task labels are formatted by `formatTaskLabel()`
- `src/infrastructure/` - D1 and Telegram API integrations
- `src/utils/` - Shared time utilities

## Recurrence types

Currently supported:

- `daily` - Daily recurrence
- `monthly` - Monthly recurrence on a specified day
- `yearly` - Annual recurrence on a specified month and day (displayed as `month.day:`)

The configured period start time (`reset_at`, default `06:00`) is the shared boundary for daily, monthly, and yearly tasks. A task becomes due at that time on its scheduled calendar date, interpreted using the configured fixed UTC offset. For example, a monthly task scheduled for the 31st starts at the period boundary on the last calendar day of shorter months.

Types are registered in `src/domain/recurrence.js`. A new type must implement the `getState(task, state, date, recurrence)` contract. It may also implement `resetForNewDay(task)` when needed. Type-specific rules must not be placed in the shared webhook or Cron handlers.

Task sections and the add menu are generated from the recurrence registry. Each type still needs an application creation flow and any required detail or parameter-editing interactions. Yearly tasks use a month-then-day creation flow and display dates as `month.day:`.

Each task may also contain an optional `description`. A description is requested after the task name and can be skipped. Task descriptions are shown when opening a task; plain URLs in descriptions are displayed as Telegram links. Existing tasks without descriptions remain supported.

Existing D1 records using `period` and `schedule` remain supported. New records use `recurrence`. Existing data has not been migrated.

## Deployment

Cloudflare Workers Builds is connected to GitHub and deploys the `main` branch. The deployment command is `npx wrangler deploy`. A push to `main` triggers an automated build and deployment.

Worker configuration, the D1 binding, and Cron schedule are defined in `wrangler.toml`. Secrets remain in Cloudflare.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Adding a recurrence type](docs/ADDING_RECURRENCE_TYPES.md)
- [Changelog](CHANGELOG.md)
