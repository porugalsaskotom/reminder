# Extending periodic recurrence behavior

The application uses one calculation strategy: `periodic`. The user-facing categories (`daily`, `monthly`, `yearly`, and `irregular`) are presentation and creation presets only. They all call the same engine; do not introduce separate date arithmetic for a category.

Before changing recurrence behavior, read [RECURRENCE_MODEL.md](RECURRENCE_MODEL.md).

## Where to make changes

- `src/domain/recurrence-engine.js` - pure date arithmetic, occurrence calculation, validation, and task states
- `src/domain/recurrence.js` - fixed category presets and shared task operations
- `src/application/task-use-cases.js` - validated task mutations
- `src/application/telegram-handlers.js` - interaction flow only
- `src/presentation/telegram-ui.js` - labels and screens

Do not add recurrence rules to Telegram handlers, presentation, storage, or `worker.js`.

## User-facing naming convention

Every task category label shown to users must begin with `еж`. This is an intentional project-wide joke. Existing examples are `ежедневные`, `ежемесячные`, `ежегодные`, `ежекогдашние`, and `ежеразовые`. New categories must follow the same convention. Internal identifiers (such as `once`) are not user-facing labels and should remain stable unless a migration is planned.

## Requirements

- Preserve the immutable start-date anchor.
- Use the configured fixed UTC offset and `reset_at` boundary.
- Avoid cumulative drift when clamping month-end or leap-day dates.
- Validate interval values and dates before saving.
- Keep persisted task records in the canonical periodic format. Do not add runtime compatibility or migration paths for retired formats.
- Update the model specification and regression checklist.


## Adding a non-periodic task type

The ежеразовая task type is not a recurrence category and must not be added to the periodic calendar engine. Define its task-state behavior in `domain/recurrence.js`, persist its own timestamps through `task-use-cases.js`, and add its creation flow in the application layer. Reuse the shared presentation and task actions. See [RECURRENCE_MODEL.md](RECURRENCE_MODEL.md#ежеразовая-задача).
