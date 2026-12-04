# Extending periodic recurrence

The application uses one registered task strategy: `periodic`. Daily, weekly, monthly, and yearly schedules are represented by its `unit` and `value` fields; they are not separate task types.

Before changing recurrence behavior, read [RECURRENCE_MODEL.md](RECURRENCE_MODEL.md).

## Where to make changes

- `src/domain/recurrence-engine.js` - pure date arithmetic, occurrence calculation, validation, and task states
- `src/domain/recurrence.js` - strategy registration and shared task operations
- `src/application/task-use-cases.js` - validated task mutations
- `src/application/telegram-handlers.js` - interaction flow only
- `src/presentation/telegram-ui.js` - labels and screens

Do not add recurrence rules to Telegram handlers, presentation, storage, or `worker.js`.

## Requirements

- Preserve the immutable start-date anchor.
- Use the configured fixed UTC offset and `reset_at` boundary.
- Avoid cumulative drift when clamping month-end or leap-day dates.
- Validate interval values and dates before saving.
- Keep the migration idempotent and backward compatibility explicit if a new stored field is introduced.
- Update the model specification and regression checklist.
