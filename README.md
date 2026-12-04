# reminder

A Telegram bot for recurring tasks and reminders.

## Purpose

The bot displays periodic tasks, lets users mark them as completed, and configure notification intervals, active hours, period start time, and UTC offset.

## Infrastructure

- **Runtime:** Cloudflare Workers
- **Storage:** Cloudflare D1, `bot_state` table, `state_json` field
- **Integration:** Telegram Bot API via webhook
- **Default UTC offset:** `+04:00`
- **Cron:** `*/15 * * * *`
- **Entry point:** `src/worker.js`

The UTC offset is a manually configured fixed offset and does not automatically adjust for daylight saving time. The configured period start (`reset_at`, default `06:00`) defines the effective calendar-day boundary for every task.

## Source structure

- `src/worker.js` - Cloudflare entry points and application orchestration
- `src/application/` - Telegram command, callback, and user-flow handling
- `src/config/` - Initial state and configuration
- `src/domain/recurrence-engine.js` - Shared periodic calendar arithmetic and task-state calculation
- `src/domain/recurrence-migration.js` - Idempotent schema v5-to-v6 normalization for already-periodic task records
- `src/domain/recurrence.js` - Fixed category presets and shared periodic task operations
- `src/presentation/` - Screen text, keyboards, and task presentation
- `src/infrastructure/` - D1 and Telegram API integrations
- `src/utils/` - Shared time and timezone utilities

## Periodic tasks

All tasks use one recurrence engine and one recurrence structure. The interface keeps four categories: daily, monthly, yearly, and flexible intervals ("ежекогдашние").

```js
{
  type: "periodic",
  category: "irregular",
  start_date: "2026-12-05",
  unit: "week",
  value: 3
}
```

Supported units are `day`, `week`, `month`, and `year`. Weeks are exact seven-day multiples; months and years are calendar intervals. The immutable start date anchors all occurrences, preventing cumulative date drift when a month or year is shorter than the anchor date allows.

A task becomes due at the configured period-start time on its scheduled local calendar date. The date is interpreted using the configured fixed UTC offset. Monthly and yearly intervals of one preserve the previous behavior of waiting until the scheduled date in the current month or year. Dates such as the 31st clamp to the final day of shorter months; February 29 is observed on February 28 in non-leap years and returns to February 29 in leap years.

Daily tasks start on the current effective date automatically. Monthly tasks use buttons to select a day (1-31). Yearly tasks use month buttons followed by valid day buttons. «Ежекогдашние» tasks use year, month, and day buttons in that order; the year selector offers 12 years beginning with the current effective year. Dates are never requested as formatted text when they can be selected. The bot calculates the nearest upcoming occurrence for monthly and yearly schedules. Monthly and yearly schedule anchors retain the requested day even when the first occurrence is clamped to a shorter month or a non-leap year. All categories use the same calendar engine. New task creation asks for a task name and then offers an optional description. The `🚫` button leaves the description empty. See [interface conventions](docs/INTERFACE_CONVENTIONS.md) for the shared meaning of this symbol. Existing tasks migrated without a description receive an empty description rather than invented text.

## Stored state migration

The state loader keeps stored task records on schema version 6. It can normalize schema v5 periodic records by adding their category, filling missing descriptions with an empty string, and removing obsolete `period`/`schedule` properties. The old separate daily/monthly/yearly recurrence formats are no longer supported; an unexpected non-periodic record fails explicitly instead of being silently converted. The migration is idempotent and does not alter the D1 table schema. Preserve a backup of `state_json` before deploying a version that changes stored-state normalization.

## Deployment

Cloudflare Worker configuration, the D1 binding, and Cron schedule are defined in `wrangler.toml`. Secrets remain in Cloudflare and must never be committed to GitHub. Verify the Workers build and deployed Worker version before claiming production behavior.

## Documentation

- [Interface conventions](docs/INTERFACE_CONVENTIONS.md)

- [Unified recurrence model](docs/RECURRENCE_MODEL.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Development guide](docs/DEVELOPMENT.md)
- [Adding a recurrence type](docs/ADDING_RECURRENCE_TYPES.md)
- [Changelog](CHANGELOG.md)
