# Архитектура reminder

## Общая схема

Telegram отправляет обновления в webhook Cloudflare Worker. Worker использует доменную модель, читает и сохраняет состояние в D1, вызывает Telegram Bot API и формирует ответы. Cron запускает проверку напоминаний.

## Структура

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
│   │       └── monthly.js
│   ├── infrastructure/
│   │   ├── storage.js
│   │   └── telegram.js
│   └── utils/
│       └── time.js
├── wrangler.toml
├── docs/
└── README.md
```

## Слои

### Entry point - worker.js

Содержит только Cloudflare handlers (`fetch`, `scheduled`) и пока ещё часть прикладной оркестрации, Telegram UI и сценариев. По мере следующих этапов эти области будут выделены в отдельные application и presentation модули.

### Domain - domain/

Доменная модель не должна зависеть от Telegram или D1.

- `recurrence.js` - реестр типов повторения, совместимость со старым форматом и общие операции над задачами
- `task-types/daily.js` - правила ежедневной задачи
- `task-types/monthly.js` - правила ежемесячной задачи

Контракт типа повторения:

- обязательный `type`
- обязательный `getState(task, state, date, recurrence)`, возвращающий `active`, `waiting`, `done` или собственный поддерживаемый статус
- необязательный `resetForNewDay(task)`, если типу нужно особое поведение при смене дня

Новый тип регистрируется через `registerRecurrenceType()`. Например, будущий `yearly.js` должен содержать только правила ежегодного цикла, а не Telegram-кнопки или SQL.

### Infrastructure - infrastructure/

- `storage.js` - чтение и запись записи состояния в D1
- `telegram.js` - транспортные вызовы Telegram Bot API и удаление сообщений

### Utils - utils/

- `time.js` - часовой пояс, разбор времени, ключ дня, временные окна и форматирование

### Config - config/

- `default-state.js` - начальное состояние приложения

## Модель данных и обратная совместимость

Новая форма:

- ежедневная: `recurrence: { type: "daily" }`
- ежемесячная: `recurrence: { type: "monthly", day: 1..31 }`

Завершение хранится в `last_completed_at`.

Старые записи поддерживаются:

- `period: "daily"`
- `period: "monthly"` вместе с `schedule.day`

`taskRecurrence()` нормализует старые и новые записи. Миграция существующей D1 не выполнялась. Не менять формат `state_json` без отдельного плана миграции.

## Инфраструктура production

Bindings:

- `BOT_TOKEN` - секрет Telegram
- `CHAT_ID` - целевой чат
- `WEBHOOK_SECRET` - секрет проверки webhook
- `DB` - D1 database

Часовой пояс: `Asia/Tbilisi`. Cron: `*/15 * * * *`.

Секреты не должны попадать в GitHub.

## Следующие этапы рефакторинга

1. Вынести Telegram UI (экраны, клавиатуры, форматирование)
2. Вынести обработчики команд, сообщений и callback в application layer
3. Вынести сценарии создания и редактирования задач
4. Сделать UI списка задач динамическим по зарегистрированным типам повторения
5. Добавить тесты доменной логики, включая границы месяца и года

До завершения этих этапов новые типы повторения требуют также добавить соответствующий сценарий создания и отображение в UI. Одной регистрации доменного типа пока недостаточно.
