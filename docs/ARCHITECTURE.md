# reminder architecture

## Overview

Telegram sends updates to the Cloudflare Worker webhook. The Worker uses the domain model, calls presentation modules to build the interface, reads and writes state in D1, and calls the Telegram Bot API. Cron triggers reminder processing.

## Source structure

```text
reminder/
├── src/
│   ├── worker.js
│   ├── config/
│   │   └── default-state.js
│   ├── domain/
│   │   ├── recurrence.js
│   │   └── task-types/
│   │       ├── daily.js
│   │       ├── monthly.js
│   │       └── yearly.js
│   ├── application/
│   │   ├── telegram-handlers.js
│   │   └── task-use-cases.js
│   ├── presentation/
│   │   └── telegram-ui.js
│   ├── infrastructure/
│   │   ├── storage.js
│   │   └── telegram.js
│   └── utils/
│       └── time.js
├── wrangler.toml
├── docs/
└── README.md
```

## Layers

### Entry point - worker.js

Contains only Cloudflare handlers (`fetch`, `scheduled`), state loading and saving, and application orchestration. Telegram command, message, and callback flows belong in `application/telegram-handlers.js`.

### Domain - domain/

The domain model must not depend on Telegram or D1.

- `recurrence.js` - recurrence type registry, legacy-format compatibility, and shared task operations
- `task-types/daily.js` - daily task rules
- `task-types/monthly.js` - monthly task rules
- `task-types/yearly.js` - annual task rules

Recurrence type contract:

- required `type`
- required `getState(task, state, date, recurrence)`, returning `active`, `waiting`, `done`, or `unsupported`
- optional `resetForNewDay(task)` for type-specific cleanup when the shared period boundary advances

All recurrence types use the shared period boundary configured by `reset_at` (default `06:00`). The effective calendar date changes at that local time, not at midnight. Daily tasks are cleared when that boundary advances; monthly and yearly tasks become due at the same configured time on their scheduled date. The boundary is interpreted using `utc_offset`.

Register new types with `registerRecurrenceType()`. For automatic UI integration, a type definition also provides `ui.sectionLabel`, `ui.addLabel`, and `ui.creation` (`text`, `day_then_text`, or `month_day_then_text`). A type may define `sortTasks(tasks, date, state)` when custom sorting is needed. Yearly rules and their calendar-date validation live in `yearly.js`, not in Telegram buttons or SQL.

### Application - application/

- `telegram-handlers.js` - Telegram command and callback routing, interaction flows, and settings scenarios
- `task-use-cases.js` - task creation, renaming, description updates, day/date changes, completion, and deletion operations
- Receives Telegram transport, state persistence, and UI functions through injected dependencies

### Presentation - presentation/

- `telegram-ui.js` - screen text, inline keyboards, screen-message management, and task presentation; exports the shared `formatTaskLabel()` used by both task lists and detail screens
- Receives Telegram and storage functions through a dependency object instead of importing infrastructure directly

### Infrastructure - infrastructure/

- `storage.js` - reading and writing the state record in D1
- `telegram.js` - Telegram Bot API transport calls and message deletion

### Utils - utils/

- `time.js` - fixed UTC-offset parsing, local day keys, time windows, and formatting

### Config - config/

- `default-state.js` - application initial state, including the default UTC offset

## Data model and backward compatibility

New format:

- Daily: `recurrence: { type: "daily" }`
- Monthly: `recurrence: { type: "monthly", day: 1..31 }`
- Yearly: `recurrence: { type: "yearly", month: 1..12, day: 1..31 }`
- Optional task description: `description: "..." ` (empty or absent for older tasks)
- Timezone: `utc_offset: "+04:00"` (or another valid fixed UTC offset)
- Period start: `reset_at: "06:00"` (shared by daily, monthly, and yearly recurrence)

Yearly date validation allows February 29, but rejects dates that cannot exist in the selected month. In non-leap years, February 29 is observed on February 28.

The default offset for existing state records without `utc_offset` remains `+04:00`. Supported offsets range from `-12:00` to `+14:00` in `чч:мм` format. The offset is fixed and does not automatically change for daylight saving time.

Completion is stored in `last_completed_at`. Task descriptions are optional plain text stored on the task object. Existing tasks without the field are treated as having no description. Telegram clients automatically recognize ordinary URLs in the description text.

Legacy records remain supported:

- `period: "daily"`
- `period: "monthly"` together with `schedule.day`

`taskRecurrence()` normalizes legacy and current records. No D1 migration has been performed. Do not change the `state_json` format without a separate migration plan.

## Production infrastructure

Bindings:

- `BOT_TOKEN` - Telegram bot secret
- `CHAT_ID` - target chat
- `WEBHOOK_SECRET` - webhook verification secret
- `DB` - D1 database

Default UTC offset: `+04:00`. Cron: `*/15 * * * *`.

Secrets must never be committed to GitHub.

## Next refactoring steps

1. Verify the current build and the main Telegram flows after each change

Task lists and the add menu are generated from registered recurrence types. Daily, monthly, and yearly recurrence strategies are registered. Yearly dates are displayed as `month.day:`.
