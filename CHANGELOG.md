# Changelog

## 2026-12-03 - фиксация исходного состояния

- Получен исходный код Worker из Cloudflare daily-reminder
- Сохранён в src/worker.js без намеренного изменения логики
- Зафиксирована инфраструктура: Workers, D1, Telegram webhook, Cron */15 * * * *
- Добавлены README, архитектурная документация и правила разработки
- Production Worker не изменялся
- Автоматический деплой из GitHub ещё не подключён

## 2026-12-03 - подготовка Git-интеграции

- Добавлен `wrangler.toml` с текущими именем Worker, entry point, compatibility date, D1 binding и Cron
- Код в GitHub сверён с production Worker: содержимое совпадает полностью
- Production Worker не изменялся; подключение Workers Builds ожидает авторизации GitHub App в Cloudflare Dashboard
