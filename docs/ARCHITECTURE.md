# Архитектура reminder

## Общая схема

Telegram отправляет обновления в webhook Cloudflare Worker. Worker читает состояние из D1, обрабатывает команду или callback и сохраняет состояние. Cron запускает проверку напоминаний.

## Структура

```text
reminder/
├── src/
│   └── worker.js
├── wrangler.toml
├── docs/
│   ├── ARCHITECTURE.md
│   └── DEVELOPMENT.md
├── README.md
└── CHANGELOG.md
```

На этапе переноса исходник оставлен одним файлом, чтобы не менять поведение. Разделение на модули - отдельный последующий этап.

## Области ответственности worker.js

1. Конфигурация и значения состояния по умолчанию
2. Работа с датами, часовыми поясами, временем сброса и временными окнами
3. Модель задач: recurrence, вычисление состояния и сортировка
4. Тексты экранов и Telegram inline-клавиатуры
5. Чтение и запись состояния в D1
6. Вызовы Telegram Bot API
7. Обработка сообщений, команд и callback-кнопок
8. Проверка и отправка напоминаний
9. Точки входа Cloudflare: fetch и scheduled

## Хранение данных

Используется одна запись в таблице D1 bot_state, id = 1, поле state_json содержит JSON состояния.

Основные поля:
- tasks, next_task_id
- interval, start, end
- reset_at, current_day
- last_reminder_at, enabled
- pending_action и поля состояния Telegram-экранов
- schema_version (значение по умолчанию 4)

Список не исчерпывающий. Перед изменением формата нужно проверить все обращения в исходнике и реальные данные D1.

## Модель задач

Новая форма:
- ежедневная: recurrence: { type: "daily" }
- ежемесячная: recurrence: { type: "monthly", day: 1..31 }

Завершение хранится в last_completed_at.

Для совместимости распознаётся старая форма:
- period: "daily"
- period: "monthly" вместе с schedule.day

taskRecurrence нормализует старые и новые записи. taskState вычисляет active, waiting, done или unsupported.

## Инфраструктура

Bindings production Worker:
- BOT_TOKEN - секрет Telegram
- CHAT_ID - целевой чат
- WEBHOOK_SECRET - секрет проверки webhook
- DB - D1 database

Часовой пояс: Asia/Tbilisi. Cron: */15 * * * *.

Секреты не должны попадать в GitHub.

## Наблюдения для отдельного аудита

Исходник перенесён без исправлений. При чтении обнаружены потенциальные несогласованности:

- В scheduled ежедневный сброс проверяет t.period === "daily", а webhook использует taskRecurrence(t).type === "daily". Для задач новой формы это может дать разное поведение.
- showTaskDetail всё ещё проверяет period и schedule для отображения ежемесячной задачи, хотя новые записи используют recurrence.
- Возможные неиспользуемые функции требуют отдельной проверки ссылок.

Это не исправлялось в рамках переноса. Проверить отдельными тестами перед рефакторингом.
