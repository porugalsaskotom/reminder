# Changelog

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
- Current-task details show the description and a "✓ готово" action; completing a task removes it from the current list
- All-task details support "✓ готово" and "↶ вернуть", plus description editing and clearing
- Plain URLs in descriptions are shown as Telegram links
- Existing tasks without descriptions remain compatible; no D1 migration was required


## 2026-12-04 - shared period start time

- Renamed the user-facing daily reset setting to "period start time"
- Applied the configured period boundary to daily, monthly, and yearly recurrence
- Monthly and yearly tasks now become due at the configured time on their scheduled calendar date, using the fixed UTC offset
- Moved the next-reminder estimate to the first line of the settings screen and renamed the period-start button
- No D1 migration, Cloudflare configuration, webhook, Cron schedule, or production deployment was performed

## 2026-12-04 - configurable UTC offset

- Added a manual UTC offset setting in `+чч:мм` or `-чч:мм` format
- Applied the selected offset to daily resets, monthly and yearly recurrence dates, notification windows, and displayed reminder times
- Kept `+04:00` as the default for existing state records
- Clarified that the setting is a fixed offset and does not automatically adjust for daylight saving time
- Standardized time-format prompts to lowercase `чч:мм`

## 2026-12-04 - yearly date validation

- Added shared calendar validation for yearly month/day values
- Applied validation when creating and editing yearly tasks, as well as when evaluating yearly task state
- February 29 remains valid; impossible dates such as February 30 are rejected before they can be saved
- Updated the architecture guide to include the yearly module and describe its validation
- No D1 data, Cloudflare configuration, webhook, Cron schedule, or production deployment was changed


## 2026-12-04 - yearly recurrence

- Added a yearly task type with month-and-day recurrence
- Added month/day selection when creating yearly tasks and date editing from task details
- Displayed yearly dates as `month.day:` in the all-tasks list
- Sorted yearly tasks by calendar date and treated February 29 as February 28 in non-leap years
- Updated architecture and development documentation
- No existing task records or production infrastructure were migrated or changed

## 2026-12-04 - agent onboarding and recurrence type guide

- Made `AGENTS.md` the explicit entry point with task-specific reading paths
- Added a dedicated guide for adding recurrence types, including current registry and UI integration limits
- Linked the guide from the development documentation and README
- No application logic, production data, or deployment configuration was changed

## 2026-12-04 - task status markers

- Removed strikethrough formatting from completed tasks in the all-tasks view
- Completed tasks are marked with a checkmark; unfinished and waiting tasks have no status symbol
- No task data or production infrastructure was changed

## 2026-12-04 - automated tests paused

- Removed the temporary automated test files and Node.js test-runner configuration
- Updated the documentation to state that automated tests are not currently being written or maintained
- Future changes will be checked through focused review and available build/runtime verification
- No production logic, D1 data, Cloudflare configuration, or deployment settings were changed

## 2026-12-04 - automated test foundation

- Added a Node.js built-in test runner configuration and the `npm test` command
- Added deterministic tests for timezone handling, task-day boundaries, date rollover, and active time windows
- Added recurrence tests for daily and monthly tasks, legacy records, leap years, short months, and unsupported types
- Added task use-case tests for creation, editing, completion toggling, and deletion
- Documented the test suite and local test command
- No production logic, D1 data, Cloudflare configuration, or deployment settings were changed

## 2026-12-03 - initial project snapshot

- Retrieved the original Worker source from Cloudflare daily-reminder
- Saved it as `src/worker.js` without intentionally changing its logic
- Recorded the infrastructure: Workers, D1, Telegram webhook, and Cron `*/15 * * * *`
- Added the README, architecture documentation, and development guide
- Production Worker was not modified
- Automated deployment from GitHub had not yet been connected

## 2026-12-03 - Git integration setup

- Added `wrangler.toml` with the current Worker name, entry point, compatibility date, D1 binding, and Cron schedule
- Compared the GitHub code with the production Worker; the contents matched completely
- Production Worker was not modified; connecting Workers Builds was waiting for GitHub App authorization in the Cloudflare Dashboard

## 2026-12-04 - initial modular refactoring

- Moved initial state values to `src/config/default-state.js`
- Moved time and timezone utilities to `src/utils/time.js`
- Created a recurrence type registry and separate daily and monthly task modules
- Moved D1 operations to `src/infrastructure/storage.js`
- Moved Telegram Bot API calls to `src/infrastructure/telegram.js`
- Converted `src/worker.js` to ES modules
- Preserved support for legacy D1 records using `period` and `schedule`
- Daily reset and task details now use the shared recurrence type mechanism
- Updated the README, architecture guide, and development guide
- D1 data format, bindings, webhook, and Cron were not changed
- UI and application handlers were still in `worker.js` and planned for later extraction

## 2026-12-04 - Telegram presentation layer

- Moved screen text, inline keyboards, and screen-message management to `src/presentation/telegram-ui.js`
- Presentation receives Telegram and storage functions through a dependency object
- Kept the Worker as the entry point; application handlers were still in the Worker at this stage
- Updated the README, architecture guide, and development guide
- D1 format, bindings, webhook, and Cron were not changed

## 2026-12-04 - application handlers

- Moved Telegram callback and message flows from `worker.js` to `src/application/telegram-handlers.js`
- Handlers receive Telegram, storage, and presentation dependencies through injection
- Kept `worker.js` as the Cloudflare entry point and webhook/Cron orchestrator

## 2026-12-04 - task use cases

- Added `src/application/task-use-cases.js` with task creation, renaming, monthly day changes, completion toggling, and deletion
- Updated Telegram handlers to call use cases instead of mutating tasks directly

## 2026-12-04 - registry-driven task UI

- Task lists and the add menu are now generated from registered recurrence types
- Added UI metadata to the daily and monthly task types
- The task creation flow is selected through `ui.creation`; recurrence objects are preserved in full
