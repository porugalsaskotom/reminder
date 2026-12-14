# Development guide

## Core principle

Preserve working behavior and make internal changes in small, verifiable steps. Domain logic must not depend on Telegram or D1.

## Critical constraints

1. Do not delete or recreate the D1 database, the `bot_state` table, or the record with `id = 1`.
2. Back up the existing `state_json` before deploying any state-normalization change.
3. Do not rename the `BOT_TOKEN`, `CHAT_ID`, `WEBHOOK_SECRET`, or `DB` bindings.
4. Never commit tokens or secrets to GitHub.
5. Do not change the `*/15 * * * *` Cron schedule or webhook URL without a concrete need.
6. Do not combine unrelated interface and infrastructure changes.
7. Keep recurrence rules out of webhook handlers and `worker.js`. Ежеразовое выполнение state is handled in the domain/use-case layers and never resets on the period boundary.

## Naming convention

All user-facing task category names must begin with `еж`. This is an intentional project-wide joke, not a technical naming requirement: use names such as `ежедневные`, `ежемесячные`, `ежегодные`, `ежекогдашние`, and `ежеразовые`. Apply the rule to every new category. Keep internal identifiers and stored values such as `type: "once"` unchanged unless a separate migration is explicitly planned.

## Module boundaries

- `domain/recurrence-engine.js` - pure periodic date arithmetic and task-state rules
- `domain/recurrence.js` - fixed task-type definitions and shared task-state operations
- `application/` - user flows and task use cases
- `presentation/` - Telegram screens and formatting
- `infrastructure/` - D1 and Telegram API
- `utils/time.js` - shared timezone and effective-day functions

## Periodic recurrence contract

Periodic tasks use `recurrence: { type: "periodic", start_date, unit, value }`. ежеразовые задачи use `type: "once"`, `created_at`, and nullable `completed_at`, with no recurrence field.

- `start_date` is immutable and anchors every occurrence.
- `unit` is `day`, `week`, `month`, or `year`.
- `value` is a positive integer.
- Weeks are exact multiples of seven days.
- Months and years use calendar arithmetic. Clamp invalid target dates to the final day of the target month, but always calculate from the original anchor to prevent cumulative drift.
- Use `dayKey()` and `dayStart()` with the configured `reset_at` and `utc_offset`; never use UTC midnight as the task boundary.

New task creation is category-specific and date selection is button-based: daily starts on the current effective date; monthly selects a day (1-31); yearly selects month then day; «ежекогдашние» selects year (current effective year through +11), then month, then a valid day, followed by unit and interval. Never ask users to type a formatted date when the date can be selected from buttons. Monthly/yearly schedules preserve their requested anchor day separately from a potentially clamped first start date. Every new task requires a name. Its description is optional: show an icon-only `🚫` button at the description prompt, and treat its callback as an instruction to leave that field empty. Apply the same symbol consistently to other optional fields. See [INTERFACE_CONVENTIONS.md](INTERFACE_CONVENTIONS.md).

## Telegram task navigation

Keep the command menu split into current tasks, one command for each task category, and settings. Use the snake_case command names `one_off_tasks`, `daily_tasks`, `monthly_tasks`, `yearly_tasks`, and `irregular_tasks`. Each category view must filter strictly to its own type, display the list under «задачи», and place a separate «добавить» message with one plus button below it. Do not reintroduce the combined all-tasks screen or `/all_tasks` command.

## Task display rules

Task status markers and recurrence labels are separate:

| State | Marker |
| --- | --- |
| `active` | none |
| `waiting` | `◷` |
| `done` | `✓` |

The same `formatTaskLabel()` function must be used in task lists and detail screens. In category lists, daily tasks have no recurrence prefix, monthly tasks show the zero-padded day as `DD`, yearly tasks show zero-padded month and day as `MM.DD`, and flexible intervals use `раз в N ...` wording (for example, `раз в 2 дня`, `раз в 12 недель`, `раз в 4 года`). Check all three states after changes.

## Verification policy

Automated tests are not currently maintained. Use focused review, syntax/build checks, and deterministic local checks where practical. Do not claim a test or deployment succeeded unless it was actually run and observed.

## Stored-data safety

- Keep production tasks in the canonical periodic format.
- Back up D1 `state_json` before any intentional change to persisted task data.
- Never rewrite or reset production records as part of an ordinary code deployment.
- If an old backup must be restored, convert and verify it as a separate, deliberate operation before replacing production state.

## Change workflow

1. Read the current code and documentation.
2. Identify affected consumers and stored fields.
3. Make a small change in the appropriate layer.
4. Inspect the complete diff against the current `main` version before committing. Check every changed line for scope, correctness, and accidental edits.
5. Correct any issue found in the diff; do not commit until the review is clean.
6. Run available syntax/build and focused regression checks.
7. Update documentation and changelog when behavior or project rules change.
8. Commit directly to `main`; do not create a feature branch or pull request for ordinary work.
9. Check Cloudflare build and deployed version after the commit. Report deployment only when confirmed.

## Current recurrence modules

The application has one periodic calculation engine and a fixed set of four category presets. To add a unit or calculation behavior, extend the shared engine and validation, then update the recurrence specification and regression checklist. Do not reintroduce separate daily/monthly/yearly strategies or a dynamic strategy registry.
