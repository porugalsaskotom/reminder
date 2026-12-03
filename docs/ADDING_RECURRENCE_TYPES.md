# Adding a recurrence type

This guide describes how to add a task recurrence type to the current reminder architecture. Read it before implementing any new type.

## Important: what the registry does and does not do

The recurrence registry in `src/domain/recurrence.js` provides shared type lookup and delegates task-state calculation. The presentation layer also uses registered type metadata to generate task sections and add-menu entries.

Registration alone does **not** implement the complete user-facing feature. Creation prompts are currently handled by explicit branches in `src/application/telegram-handlers.js`; task details and some editing operations contain type-specific behavior for monthly and yearly tasks. Inspect these integration points whenever adding a type.

## 1. Define the domain strategy

Create `src/domain/task-types/<type>.js` and export a definition object.

Required contract:

- `type`: stable string identifier stored in task data
- `getState(task, state, date, recurrence)`: return one of `active`, `waiting`, `done`, or `unsupported`

Optional contract:

- `resetForNewDay(task)`: optional type-specific cleanup when the shared period boundary advances
- `sortTasks(tasks, date, state)`: return a sorted copy or array for this type's section

Keep recurrence rules in the domain module. Do not import Telegram, D1, application handlers, or presentation modules into it. Use shared date/time helpers from `src/utils/time.js` where appropriate.

The recurrence object is persisted on the task, for example:

```js
{ type: "yearly", month: 5, day: 12 }
```

Preserve all type-specific properties. Do not silently normalize away unknown recurrence fields.

## 2. Add UI registration metadata

The current list and add-menu presentation reads these optional fields from `definition.ui`:

- `sectionLabel`: label shown above the type's task list
- `addLabel`: label used in the add menu
- `creation`: currently supported values are `text`, `day_then_text`, and `month_day_then_text`

The current creation handler interprets `text` as asking for the task text immediately, `day_then_text` as selecting a day (1-31) before asking for the text, and `month_day_then_text` as selecting a month and day before asking for the text. These are not yet a fully extensible prompt-strategy registry. If a new type needs different inputs, validation, or multiple parameters, explicitly design and implement the corresponding application flow rather than pretending metadata alone handles it.

## 3. Register the type

In `src/domain/recurrence.js`:

1. Import the new definition from `./task-types/<type>.js`
2. Call `registerRecurrenceType(newDefinition)` alongside the existing registrations

The registry validates that the definition has a `type` and a `getState()` function. Do not rely on this minimal runtime validation as a substitute for reviewing the full contract.

## 4. Integrate application flows

Inspect `src/application/telegram-handlers.js` and `src/application/task-use-cases.js`.

At minimum, decide and implement:

- How the user starts creating this type
- Which parameters are requested and in what order
- How each parameter is validated
- How pending creation state is stored and cleared on cancellation
- How the final recurrence object is passed to `createTask()`
- Whether existing tasks of this type need parameter editing
- Whether any existing use case is incorrectly type-specific and should become generic or gain a separate use case

Do not mutate task records directly in handlers. Use application use cases for task mutations. Existing `changeMonthlyTaskDay()` is deliberately monthly-specific; do not reuse it for unrelated types.

## 5. Integrate presentation and task details

Inspect `src/presentation/telegram-ui.js` and all screens that show or edit a task.

The task sections and add-menu rows are generated from the registry when the definition provides the required UI metadata. However, task detail formatting currently has a monthly-specific day prefix, and the application detail screen currently offers a monthly-only day-edit action.

Decide whether the new type needs:

- A type-specific task label or summary
- Additional detail-screen information
- Parameter-editing controls
- Special status wording or sorting
- Any changes to callback data or screen navigation

Keep formatting in presentation. Keep interaction routing in application handlers.

## 6. Check domain and reminder behavior

Trace how the type participates in:

- `taskState()`, `pendingTasks()`, and `isTaskDone()`
- `groupTasks()` and section sorting
- Shared period boundary through `state.reset_at`; optional type-specific cleanup through `resetTaskForNewDay()`
- Reminder eligibility and scheduled processing in `src/worker.js`
- Completion toggling in `src/application/task-use-cases.js`

All recurrence types share the configured period boundary (`state.reset_at`, default `06:00`) and fixed UTC offset (`state.utc_offset`). Evaluate the effective calendar date using that boundary rather than assuming midnight. A task scheduled for a date becomes due at the period-start time on that date. Check relevant boundaries immediately before and after the boundary, invalid or missing parameters, timezone behavior, and date transitions. For monthly dates, check days 29-31 and shorter-month fallback. For yearly dates, explicitly check year rollover and February 29 in leap and non-leap years. A task type that is visible in the all-tasks list but never becomes active for reminders is not complete.

## 7. Preserve stored-data compatibility

New tasks use `recurrence: { type: "...", ... }`. Existing records may use legacy `period` and `schedule` fields for daily and monthly tasks.

- Do not change the `state_json` format casually
- Do not migrate or rewrite existing records as part of an ordinary type addition
- Preserve legacy daily/monthly reads
- Preserve type-specific recurrence properties through creation and updates
- If a migration is genuinely required, stop and prepare a separate migration, compatibility, and recovery plan

## 8. Verification checklist

Automated tests are not currently being written or maintained. Use focused review and available syntax/build/runtime checks.

- [ ] New module follows the recurrence contract
- [ ] Type is registered exactly once
- [ ] Valid and invalid recurrence parameters are handled
- [ ] Task state transitions are correct at all relevant boundaries
- [ ] Task appears in the correct section and sorts correctly
- [ ] Creation flow works from start to cancellation to successful save
- [ ] Task details and parameter editing work, if applicable
- [ ] Completion and undo-completion behave correctly
- [ ] Shared period-start behavior is correct for this recurrence type, including before/after-boundary transitions
- [ ] Type-specific cleanup at the daily boundary is correct, if applicable
- [ ] Reminder selection includes/excludes the type correctly
- [ ] Existing daily/monthly tasks and legacy records remain compatible
- [ ] Final diff, callers, and consumers have been reviewed
- [ ] README/architecture/development docs and changelog are updated where needed
- [ ] Cloudflare build status is checked; production behavior is claimed only after a successful deployment is observed

## Current implementation references

- Registry and shared operations: `src/domain/recurrence.js`
- Existing examples: `src/domain/task-types/daily.js`, `src/domain/task-types/monthly.js`, and `src/domain/task-types/yearly.js`
- Creation and interaction flows: `src/application/telegram-handlers.js`
- Task mutation use cases: `src/application/task-use-cases.js`
- Lists and task presentation: `src/presentation/telegram-ui.js`
- Reminder orchestration: `src/worker.js`
- Layer boundaries and data model: `docs/ARCHITECTURE.md`
