# reminder

A Telegram bot for recurring tasks and reminders, including the user-facing categories «ежеразовые» and «ежегибкие».

## Purpose

The bot displays ежеразовые и периодические задачи, lets users mark them as completed or active again, and configure notification intervals, active hours, period start time, and UTC offset.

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
- `src/domain/recurrence.js` - Fixed task-type definitions and shared task-state operations
- `src/presentation/` - Screen text, keyboards, and task presentation
- `src/infrastructure/` - D1 and Telegram API integrations
- `src/utils/` - Shared time and timezone utilities

## Task navigation

The Telegram command menu is ordered as `/current`, `/new`, `/one_off`, `/daily`, `/monthly`, `/yearly`, `/irregular`, `/manual`, and `/settings`. The `/new` command first offers every creatable task type from the canonical task-type definitions, then opens the selected type's existing creation flow. Each category screen shows only tasks of that type under «задачи», with a single icon-only plus button as the final row of the same inline keyboard. The current-task list also ends with a plus button that opens task-type selection. Back navigation is a separate action message. The previous `*_tasks` command identifiers remain accepted as hidden aliases but are not shown in the menu. The former `/all_tasks` command is retired.

## Periodic tasks

All tasks use one recurrence engine and one recurrence structure. The interface keeps four categories: daily, monthly, yearly, and flexible intervals ("ежекогдашние"). In category lists, daily tasks have no recurrence prefix, monthly tasks show the day as two digits (`DD`), yearly tasks show month and day as two digits (`MM.DD`), and flexible tasks use concise interval wording such as `раз в 2 дня`, `раз в 12 недель`, or `раз в 4 года`.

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

A task becomes due at the configured period-start time on its scheduled local calendar date. The date is interpreted using the configured fixed UTC offset. Once due, an unfinished task remains active until completed; a completed task stays done until the next scheduled occurrence, including between monthly and yearly due dates. Dates such as the 31st clamp to the final day of shorter months; February 29 is observed on February 28 in non-leap years and returns to February 29 in leap years.

Daily tasks start on the current effective date automatically. Monthly tasks use buttons to select a day (1-31). Yearly tasks use month buttons followed by valid day buttons. «Ежекогдашние» tasks use year, month, and day buttons in that order; the year selector offers 12 years beginning with the current effective year. Dates are never requested as formatted text when they can be selected. The bot calculates the nearest upcoming occurrence for monthly and yearly schedules. Monthly and yearly schedule anchors retain the requested day even when the first occurrence is clamped to a shorter month or a non-leap year. All categories use the same calendar engine. New task creation asks for a task name and creates the task with an empty description. A description can be added or changed from task details. See [interface conventions](docs/INTERFACE_CONVENTIONS.md).

## Ежеразовые задачи

Ежеразовые задачи (single-instance tasks) are stored separately from periodic recurrence data. They have `type: "once"`, an automatically assigned ISO timestamp in `created_at`, a `start_date` calendar date, and a nullable `completed_at`. At creation, the user chooses «сегодня» or a future date. Future tasks remain hidden from task lists and reminders until the configured period-start boundary on `start_date`; then they behave like ordinary ежеразовые tasks. Completion can be toggled in either direction. Completed one-off tasks are removed by the next scheduled processor run after their activation boundary.

## Ежегибкие задачи

Ежегибкие задачи use `type: "manual"` and a required `next_due_at` calendar date. The date is selected at creation. After completing an active task, the user must either select the next appearance date (today or a future date) or choose «не повторять». Completion and the next date are saved together; leaving the date-selection flow does not complete the task. The task can be renamed and its next appearance date edited from its category detail screen. Future tasks remain visible in the category for editing but are hidden from current tasks and reminders until their date.

## Stored state

The D1 `state_json` record already contains the canonical periodic task model. The Worker loads that state and applies configuration defaults; it does not convert old task formats or run schema migrations.

## Deployment

The production Worker is linked to the `porugalsaskotom/reminder` GitHub repository through Cloudflare Workers Builds. Automatic builds are enabled for pushes to `main`; Cloudflare runs the production deploy command `npx wrangler deploy` after each push. Make and push the commit directly to GitHub `main`. There is no separate push through the Cloudflare dashboard or Dash Quest, and no GitHub Actions workflow is part of this deployment path. No manual deploy command is needed during normal work.

The Cloudflare Workers Builds connection and its deploy command are configured in Cloudflare. The Worker runtime settings, D1 binding, and Cron schedule are defined in `wrangler.toml`. Secrets remain in Cloudflare and must never be committed to GitHub.

## Project standards

This repository follows the shared [Project Standards](https://github.com/porugalsaskotom/project-standards). The root `AGENTS.md` links the applicable shared documents and local project-specific extensions.

## Documentation

- [Interface conventions](docs/INTERFACE_CONVENTIONS.md)
- [Unified recurrence model](docs/RECURRENCE_MODEL.md)
- [Architecture reference](docs/ARCHITECTURE.md)
- [Development reference](docs/DEVELOPMENT.md)
- [Local architecture standards](project-workflow/architecture.md)
- [Local development standards](project-workflow/development.md)
- [Adding a recurrence type](docs/ADDING_RECURRENCE_TYPES.md)
- [Changelog](CHANGELOG.md)
