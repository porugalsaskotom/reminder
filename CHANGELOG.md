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


## 2026-12-04 - начальный модульный рефакторинг

- Вынесены значения начального состояния в `src/config/default-state.js`
- Вынесены функции времени и часового пояса в `src/utils/time.js`
- Создан реестр типов повторения и отдельные модули ежедневной и ежемесячной задач
- Вынесены операции D1 в `src/infrastructure/storage.js`
- Вынесены вызовы Telegram Bot API в `src/infrastructure/telegram.js`
- `src/worker.js` переведён на ES-модули
- Сохранена поддержка старых записей D1 с `period` и `schedule`
- Ежедневный сброс и экран деталей используют общий механизм распознавания типа повторения
- Обновлены README, архитектура и правила разработки
- Формат данных D1, bindings, webhook и Cron не менялись
- UI и application handlers пока остаются в worker.js и будут выделены следующими этапами


## 2026-12-04 - выделение Telegram presentation layer

- Тексты экранов, inline-клавиатуры и управление сообщениями экранов вынесены в `src/presentation/telegram-ui.js`
- Presentation получает Telegram и storage-функции через объект зависимостей
- Worker оставлен точкой входа и пока содержит application handlers
- Обновлены README, архитектура и правила разработки
- Формат D1, bindings, webhook и Cron не менялись
\n\n## 2026-12-04\n\n- Вынесены Telegram callback- и message-сценарии из `worker.js` в `src/application/telegram-handlers.js`\n- Обработчики получают Telegram, storage и presentation через внедряемые зависимости\n- `worker.js` оставлен точкой входа Cloudflare и оркестратором webhook/Cron\n

## 2026-12-04 - task use cases

- Добавлен `src/application/task-use-cases.js` с операциями создания, переименования, изменения дня ежемесячной задачи, переключения выполнения и удаления
- Telegram handlers переведены на вызов use cases вместо прямого изменения задач
\n\n## 2026-12-04 - registry-driven task UI\n\n- Списки задач и меню добавления строятся по зарегистрированным типам повторения\n- Метаданные UI добавлены в ежедневный и ежемесячный типы\n- Сценарий создания задачи выбирается по `ui.creation`; recurrence сохраняется целиком\n