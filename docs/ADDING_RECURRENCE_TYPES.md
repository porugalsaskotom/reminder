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

## User-facing labels and creation menu

Follow the category naming rule in [interface conventions](INTERFACE_CONVENTIONS.md). Keep internal identifiers separate from user-facing labels. Register each creatable type in the canonical task-type definitions returned by `getTaskTypes()`, including its user-facing `ui.sectionLabel` and `ui.creation` metadata. The `/new` type selector is generated from these definitions, so do not maintain a second hard-coded list of creation types. A type without a supported creation flow must not advertise itself as creatable.

## Requirements

- Preserve the immutable start-date anchor.
- Use the configured fixed UTC offset and `reset_at` boundary.
- Avoid cumulative drift when clamping month-end or leap-day dates.
- Validate interval values and dates before saving.
- Keep persisted task records in the canonical periodic format. Do not add runtime compatibility or migration paths for retired formats.
- Update the model specification and regression checklist.


## Adding a non-periodic task type

The ежеразовая task type is not a recurrence category and must not be added to the periodic calendar engine. Define its task-state behavior in `domain/recurrence.js`, persist its own timestamps through `task-use-cases.js`, and add its creation flow in the application layer. Reuse the shared presentation and task actions. See [RECURRENCE_MODEL.md](RECURRENCE_MODEL.md#ежеразовая-задача).


## Adding the manual task type

The ежегибкая (`manual`) task type is non-periodic and must not be added to the periodic calendar engine. Define its state behavior in `domain/recurrence.js`, persist `next_due_at`, `last_completed_at`, and final `completed_at` through `task-use-cases.js`, and keep its Telegram interaction in `application/manual-task-flow.js`. The first date is required at creation. After completion, save the completion timestamp and next date together, or choose «не повторять» to finish permanently. Reuse shared date utilities and presentation conventions. See [the manual task model](RECURRENCE_MODEL.md#ежегибкая-задача).
