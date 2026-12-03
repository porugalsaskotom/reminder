# reminder

Telegram-бот повторяющихся задач и напоминаний.

## Назначение

Бот показывает задачи, позволяет отмечать выполнение, управлять повторениями и настраивать интервал и окно уведомлений.

## Инфраструктура

- **Runtime:** Cloudflare Workers
- **Хранилище:** Cloudflare D1, таблица `bot_state`, поле `state_json`
- **Интеграция:** Telegram Bot API через webhook
- **Часовой пояс:** `Asia/Tbilisi`
- **Cron:** `*/15 * * * *`
- **Entry point:** `src/worker.js`

Секреты `BOT_TOKEN`, `CHAT_ID` и `WEBHOOK_SECRET` задаются в Cloudflare и не хранятся в репозитории.

## Структура исходников

- `src/worker.js` - точки входа Cloudflare и сборка сценариев приложения
- `src/domain/` - модель задач и правила повторения
- `src/domain/task-types/` - отдельные реализации типов повторения
- `src/infrastructure/` - D1 и Telegram API
- `src/utils/` - общие утилиты времени
- `src/config/` - значения конфигурации и начальное состояние

## Типы повторения

Сейчас поддерживаются:

- `daily` - ежедневное повторение
- `monthly` - ежемесячное повторение с днём месяца

Типы регистрируются в `src/domain/recurrence.js`. Новый тип должен реализовать контракт `getState(task, state, date, recurrence)`. При необходимости он может реализовать `resetForNewDay(task)`. Правила конкретного типа не должны попадать в общий обработчик webhook или Cron.

Старые записи D1 с полями `period` и `schedule` продолжают читаться. Новые записи используют `recurrence`. Формат существующих данных не мигрировался.

## Деплой

Cloudflare Workers Builds подключён к GitHub, ветка деплоя - `main`. Команда деплоя: `npx wrangler deploy`. Каждый push в `main` запускает автоматическую сборку и деплой.

Конфигурация Worker, D1 binding и Cron описаны в `wrangler.toml`. Секреты остаются в Cloudflare.

## Документация

- [Архитектура](docs/ARCHITECTURE.md)
- [Правила разработки](docs/DEVELOPMENT.md)
- [История изменений](CHANGELOG.md)
