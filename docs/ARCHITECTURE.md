# Архитектура reminder

## Общая схема

Telegram отправляет обновления в webhook Cloudflare Worker. Worker использует доменную модель, вызывает presentation-модули для формирования интерфейса, читает и сохраняет состояние в D1 и вызывает Telegram Bot API. Cron запускает проверку напоминаний.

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
│   ├── application/
│   │   └── telegram-handlers.js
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

## Слои

### Entry point - worker.js

Содержит только Cloudflare handlers (`fetch`, `scheduled`), загрузку/сохранение состояния и запуск прикладных модулей. Логика Telegram-команд, сообщений и callback-сценариев находится в `application/telegram-handlers.js`.

### Domain - domain/

Доменная модель не должна зависеть от Telegram или D1.

- `recurrence.js` - реестр типов повторения, совместимость со старым форматом и общие операции над задачами
- `task-types/daily.js` - правила ежедневной задачи
- `task-types/monthly.js` - правила ежемесячной задачи

Контракт типа повторения:

- обязательный `type`
- обязательный `getState(task, state, date, recurrence)`, возвращающий `active`, `waiting`, `done` или `unsupported`
- необязательный `resetForNewDay(task)`, если типу нужно особое поведение при смене дня

Новый тип регистрируется через `registerRecurrenceType()`. Для автоматического появления в интерфейсе определение типа также содержит `ui.sectionLabel`, `ui.addLabel` и `ui.creation` (`text` или `day_then_text`). При необходимости тип может определить `sortTasks(tasks, date, state)`. Например, будущий `yearly.js` должен содержать правила ежегодного цикла и метаданные интерфейса, а не Telegram-кнопки или SQL.

### Application - application/

- `telegram-handlers.js` - маршрутизация Telegram-команд и callback, сценарии взаимодействия и настроек
- `task-use-cases.js` - операции создания, переименования, изменения дня, выполнения и удаления задач
- Получает Telegram-транспорт, сохранение состояния и UI-функции через зависимости

### Presentation - presentation/

- `telegram-ui.js` - тексты экранов, inline-клавиатуры, управление сообщениями экранов и представление задач
- Модуль получает функции Telegram и сохранения состояния через объект зависимостей, а не импортирует инфраструктуру напрямую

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

1. Вынести обработчики команд, сообщений и callback в application layer
2. Вынести создание, редактирование и удаление задач в отдельные use cases
3. Сделать UI списка и меню добавления динамическими по зарегистрированным типам повторения
4. Добавить тесты доменной логики, включая границы месяца и года
5. Проверить сборку и Telegram-сценарии после каждого изменения

До завершения этих этапов новый тип повторения требует также добавить пользовательский сценарий создания и отображение в UI. Одной регистрации доменного типа пока недостаточно.
