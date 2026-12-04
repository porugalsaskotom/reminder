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

## Requirements

- Preserve the immutable start-date anchor.
- Use the configured fixed UTC offset and `reset_at` boundary.
- Avoid cumulative drift when clamping month-end or leap-day dates.
- Validate interval values and dates before saving.
- If a new stored field is introduced, update the schema normalizer and preserve the current v5-periodic-to-v6 upgrade path. Do not add compatibility for retired pre-periodic formats without an explicit migration requirement.
- Update the model specification and regression checklist.
