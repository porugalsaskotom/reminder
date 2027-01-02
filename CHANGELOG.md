# Changelog

## Unreleased

- Moved the add button into the final row of each task list, including empty lists; the current-task list now opens task-type selection from its plus button.
- Updated interface documentation to inherit the shared Telegram list-screen standard from Project Standards.

- Clarified production deployment: push commits directly to GitHub `main`; Cloudflare Workers Builds automatically deploys the Worker. No separate dashboard/Dash Quest push, GitHub Actions workflow, or routine manual deploy is involved.

- Упрощено подтверждение удаления: вопрос с названием задачи и кнопка «точно», без дополнительного предупреждения.
- В текущем списке и напоминаниях показывается только название задачи; тип и расписание видны в списках категорий и карточке задачи.
- Сохранён интервал уведомлений после выполнения задачи и возобновления общей паузы: действия в меню больше не запускают уведомления раньше заданного интервала.
- Добавлен срок окончания задач: срок редактируется в карточках из категорий; новые периодические задачи получают `ends_at: null`, а новые разовые — время создания. Новая разовая задача появляется в текущих сразу, остаётся там до выполнения и затем удаляется планировщиком.
- Для существующих задач поле `ends_at` нормализовано в `null`, что означает отсутствие срока.

- Keep monthly and yearly task state continuous between scheduled dates: unfinished tasks stay current until completed; completed tasks reset at the next occurrence

- Show the next eligible notification date and time in task details, including pause and reminder timing; remove the separate pause status text

- Added a shared «до конца недели» pause option for all notifications or one task, ending at the next Monday period boundary

- Added per-task notification pauses for the rest of the effective day or permanently with confirmation; paused tasks leave current reminders and remain accessible from their category list

- Create new tasks with an empty description and keep description editing in task details
- Kept Telegram menu descriptions in lowercase Russian and refreshed the default and `ru` command lists when a menu command is used
- Serialized webhook and Cron access to `bot_state` with an owner-token D1 lock and recovery lease
- Added the additive `bot_state_lock` migration without altering existing task records
- Added atomic D1 claims for Telegram `update_id` values to suppress duplicate and concurrent webhook deliveries
- Added a five-minute processing lease, retryable failure state, and 30-day retention for update records
- Return a retryable response for concurrent deliveries while the original update is still processing
- Added the additive `telegram_updates` schema migration without changing existing task state

- Documented the automatic Cloudflare deployment workflow and agent communication rules for this repository.
- Improved readability of the callback handler and shared Telegram handler composition without changing interaction behavior.
- Removed an unused UI dependency from the handler context.
- Centralized slash-command destinations in a command route map inside `telegram-message-handler.js`.
- Preserved command aliases, category destinations, and pending-flow cancellation when navigating by command.
- Documented the command-routing boundary in the development reference.

## 2026-12-15 - separate Telegram message and callback handlers

- Extracted callback-query handling into its own application module
- Extracted text-message and command handling into its own application module
- Kept shared flow helpers and dependency composition in `telegram-handlers.js`
- Preserved callback identifiers, state fields, and existing interaction logic

## 2026-12-15 - consistent effective-day reset and reminder timing

- Centralized effective-day rollover handling for webhook and Cron execution
- Treat a missing or invalid previous-reminder timestamp as eligible for the next scheduled reminder
- Documented reminder eligibility and existing pause semantics

## 2026-12-15 - consistent Telegram flow cancellation

- Added one helper to clear all temporary interaction state when leaving an unfinished flow
- Made navigation commands and task/category transitions cancel stale input flows
- Fixed task-name editing to return to the edited task instead of settings
- Documented cancellation destinations and the pending-flow lifecycle

## 2026-12-15 - inherit the shared Git workflow

- Made direct work on `main` the default in Project Standards
- Removed the repository-specific Git workflow so reminder inherits the shared rule
- Removed duplicated local verification instructions while retaining the project's deployment and production-data constraints

## 2026-12-15 - integrate shared Project Standards

- Added local architecture and development standards that extend the shared Project Standards documents
- Updated `AGENTS.md` to route agents to relevant shared standards and local project constraints
- Removed `PROJECT_WORKFLOW.md` and `WRITING_RULES.md`; their shared guidance now has one canonical source
- Kept reminder-specific architecture, recurrence, Telegram interaction, and production-data constraints in local documentation
- Removed repeated category naming guidance in favor of the interface conventions document

## 2026-12-15 - category-specific task navigation

- Replaced the combined all-tasks command and screen with separate commands for ежеразовые, ежедневные, ежемесячные, ежегодные, and ежекогдашние tasks
- Each category screen lists only its own tasks and has a separate add message with a single plus button
- Kept current tasks and settings as separate menu entries

## 2026-12-15 - еж task naming convention

- Renamed the user-facing one-off category to «ежеразовые»
- Added a project-wide convention: every user-facing task category name must begin with «еж»
- Kept the internal `once` task type and persisted data unchanged

## 2026-12-15 - delete actions in all tasks

- Added inline complete/undo and delete controls to every task row in the all-tasks view
- Added an explicit irreversible-delete confirmation before removing a task

## 2026-12-15 - ежеразовые задачи

- Added a separate ежеразовый тип задач with an automatic creation timestamp and no recurrence schedule
- Added ежеразовая task creation to the all-tasks menu and included active tasks in the common reminder list
- Reused the existing task detail, rename, description, delete, complete, and undo-completion actions
- Ежеразовые задачи remain completed until manually returned to active and never reset at the effective-day boundary

## 2026-12-05 - zero-padded monthly and yearly task labels

- Monthly task labels now show the day with two digits, for example `02:` and `08:`
- Yearly task labels show both month and day with two digits, for example `05.08:`
- Changed presentation and documentation only; recurrence schedules and stored task data remain unchanged

## 2026-12-05 - direct-to-main development workflow

- Standardized ordinary changes to be committed directly to `main`, without feature branches or pull requests
- Required a complete diff review against the current `main` before writing changes to GitHub
- Kept focused commits as history and rollback points; force-pushing and history rewrites are prohibited
- Required verification of the Cloudflare build and deployed Worker after each commit

## 2026-12-05 - minimal recurrence labels

- Monthly tasks show only the day number (for example, `15:`) without an ordinal suffix
- Flexible intervals use `раз в ...` wording, for example `раз в 2 дня`, `раз в 12 недель`, and `раз в 4 года`
- Kept yearly labels as `MM.DD` and daily labels without a recurrence prefix

## 2026-12-05 - compact recurrence labels and back navigation

- Made the back arrow icon-only throughout navigation and prompts without changing callback destinations
- Removed redundant recurrence wording from task labels inside category sections
- Daily tasks show no recurrence prefix; monthly tasks show the day number; yearly tasks show month.day; flexible tasks retain interval wording

# Changelog

## 2026-12-05 - remove runtime state migration

- Deleted the schema v5-to-v6 normalizer and its module
- Simplified state loading to read canonical records and merge configuration defaults only
- Removed the unused schema version marker from the default state
- Updated architecture and development documentation to state that runtime migration is not supported

## 2026-12-05 - canonical recurrence cleanup

- Removed runtime conversion of the retired separate daily/monthly/yearly recurrence formats and legacy `period`/`schedule` task shapes
- Kept the schema v5-to-v6 normalizer for periodic records so older backups from the unified-model rollout remain recoverable
- Removed unused recurrence registry and occurrence helper APIs, and stopped silently inferring missing task categories during normal operation
- Fixed task creation so the `🚫` button can actually create a task with an empty description

## 2026-12-05 - optional descriptions and empty-value control

- Made task descriptions optional for every recurrence category
- Added an icon-only `🚫` inline button to leave the new task description empty
- Documented `🚫` as the universal control for leaving an optional field empty


## 2026-12-05 - hierarchical button-based date selection

- Replaced date text prompts with Telegram button selectors across monthly, yearly, and flexible task creation
- Monthly dates select a day; yearly dates select month then day; flexible dates select year, month, then a valid day
- The flexible year selector offers 12 years beginning with the current effective year
- Daily tasks continue to use the current effective date automatically
- Existing task records and start dates are not rewritten

## 2026-12-05 - category-aware task start dates

- Daily tasks now start on the current effective date without asking for a date
- Monthly tasks ask for a day number and start at its nearest upcoming calendar occurrence
- Yearly tasks ask for a day and month and start at the nearest upcoming annual occurrence
- Flexible «ежекогдашние» tasks retain the full start-date, unit, and interval prompts
- Preserve requested month/day anchors when the first occurrence is clamped for short months or non-leap years
- Existing task start dates and stored task records are not rewritten

## 2026-12-05 - unified periodic recurrence foundation

- Added a shared recurrence engine for day, week, month, and year intervals
- Added immutable start-date occurrence calculations with non-drifting month-end and leap-day clamping
- Added migration of daily, monthly, yearly, and legacy recurrence records to schema version 5
- Switched recurrence lookup, task state, presentation grouping, and task use cases to one periodic strategy
- Added task creation prompts for start date, unit, interval amount, name, and required description
- Applied the configured period-start time and fixed UTC offset to periodic task due dates
- No D1 table/schema change or production deployment was performed

## 2026-12-04 - compact task and settings controls

- Replaced task completion and return button labels with their icons
- Put task name and description editing side by side, with compact icon-only completion/return and delete actions below
- Removed recurrence date-edit buttons from task details
- Removed decorative icons from settings buttons

## 2026-12-04 - shared task label formatting

- Centralized task status markers and recurrence prefixes in one formatter used by task lists and detail screens
- Documented the display contract for active, waiting, and done tasks, plus a focused regression checklist
- Kept task actions, recurrence rules, task data, and production infrastructure unchanged

## 2026-12-04 - task descriptions and ready/return actions

- Added an optional description to every task type; users can skip it during creation
- Added task detail screens from both current tasks and all tasks
- Current-task details show the description and a completion action; completing a task removes it from the current list
- All-task details support completion and return, plus description editing and clearing
- Plain URLs in descriptions are shown as Telegram links
- Existing tasks without descriptions remain compatible; no D1 migration was required

## 2026-12-04 - shared period start time

- Renamed the user-facing daily reset setting to "period start time"
- Applied the configured period boundary to daily, monthly, and yearly recurrence
- Monthly and yearly tasks become due at the configured time on their scheduled calendar date, using the fixed UTC offset
- No D1 migration, Cloudflare configuration, webhook, Cron schedule, or production deployment was performed
