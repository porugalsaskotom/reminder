# Interface conventions

## Task category naming

Every user-facing task category name must begin with `еж`. This is an intentional project-wide joke and applies to all existing and future categories. Examples: `ежеразовые`, `ежедневные`, `ежемесячные`, `ежегодные`, `ежекогдашние`, `ежегибкие`. Keep internal code identifiers and stored values (for example, `type: "once"`) unchanged; the rule applies to names shown to users and to documentation terminology.

## Telegram command menu

The command menu order is `/current`, `/new`, `/one_off`, `/daily`, `/monthly`, `/yearly`, `/irregular`, `/manual`, and `/settings`. Keep command identifiers concise and do not append `_tasks`. Descriptions are lowercase Russian labels: `текущие`, `новая задача`, `ежеразовые`, `ежедневные`, `ежемесячные`, `ежегодные`, `ежекогдашние`, `ежегибкие`, and `настройки`. Telegram command identifiers are technical values: the Bot API only accepts lowercase English letters, digits, and underscores ([BotCommand](https://core.telegram.org/bots/api#botcommand)). Register descriptions for both the default command list and the `ru` language scope. The old `*_tasks` identifiers may remain accepted as hidden aliases for compatibility, but must not appear in the menu. «Ежекогдашние» represents user-selected intervals; «ежегибкие» represents tasks whose next date is manually selected after each completion. Do not conflate these types or introduce a quarterly category unless the product model explicitly supports it.

The `/new` command starts a type-selection screen. Build its choices from the canonical task-type definitions (the same definitions used by category screens), so every creatable type appears automatically. Selecting a type continues through that type's existing creation flow.

## List screens

The shared [Telegram bot interface standard](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/telegram-bot-interface.md) defines button placement, the final ➕ row, empty lists, back navigation, and action symbols. Apply it to every list screen; do not duplicate or override those rules here.

Reminder-specific list behavior:

- The current-task list is a list of tasks of different types. Its final ➕ button opens the existing task-type selection flow (the same flow as /new).
- A task-category screen contains only tasks of that category. Its final ➕ button starts creation directly for that category.
- The «все задачи» screen is a fixed list of supported task types, not a user-managed category list; users cannot create new task types from it.
- A category's back navigation is a separate action message. It must not be placed after the add button in the list keyboard.
- An empty current-task or category list still contains its final ➕ button.

## Current tasks and reminder text

The current-task list and reminder messages show only each task's name. Do not include recurrence type, schedule date, status marker, or pause marker there. Show recurrence details, descriptions, and task settings after the user opens a task or in its category list.

## Empty optional value

The icon-only symbol `🚫` means **leave this optional field empty**.

- Use the symbol as an inline-button label without accompanying text.
- Selecting it skips the current optional field and continues the flow.
- Store the field as an empty value using that field's normal representation (for task descriptions, an empty string).
- The symbol means “leave empty”, not “delete or clear an already saved value”.
- Use it consistently anywhere the bot asks for a value that is allowed to be empty.
- Do not require users to type a word or punctuation mark to skip an optional field.

Task creation does not ask for a description. New tasks store an empty description; users can add or change it from the task detail screen.

## Task creation order

Task creation in Reminder follows one consistent sequence: **first determine when the task starts, then determine its recurrence if needed, and ask for the task name last**. Do not ask for the name before schedule details.

- One-off tasks: ask «когда начать задачу?» with «сегодня» and «задать дату». If today is selected, proceed directly to the name. If a date is selected, ask for the date and then the name.
- Daily tasks: the start date and recurrence are implicit (today, every day). Ask only for the name.
- Monthly tasks: ask for the first occurrence by month day (1–31), then ask for the name. The recurrence is fixed at once per month and does not need a separate question.
- Yearly tasks: ask for the first occurrence by month and day, then ask for the name. The recurrence is fixed at once per year and does not need a separate question.
- User-interval («ежекогдашние») tasks: ask for the first start date, then the recurrence unit (days, weeks, months, or years), then the interval amount, and finally the name.
- Flexible («ежегибкие») tasks: ask for the first due date, then the name. The next date is selected manually after each completion, so no recurrence question is needed.

Use a consistent date-component order wherever a date is requested:
- Full date: year → month → day.
- Date without a year: month → day.
- If the year is implicit or not part of the schedule, do not ask for it.
- If a task type has a shortcut such as «сегодня», offer it before opening the date-component selectors.

This rule applies to all future task types added to Reminder. Determine all required schedule information before requesting the task name. Daily tasks are the exception only in that their date and recurrence are implicit, so they proceed straight to the name.

## Task deletion confirmation

Ask only «точно удалить задачу „название“?» and use «точно» as the confirmation button. Do not add a separate warning paragraph. Keep the back arrow as the cancellation action.

## Back navigation and interaction flows

Follow the shared [Telegram bot interface standard](https://github.com/porugalsaskotom/project-standards/blob/main/project-workflow/telegram-bot-interface.md).

- On ordinary screens, `←` returns to the previous screen.
- Inside any unsaved creation or editing flow, `←` cancels the entire operation and returns to the screen where that operation began. It does not move one step backward inside a form.
- Keep each creation or editing flow in the same Telegram message as its originating screen. Replace that message at every step; do not leave the old list or detail message alongside a new prompt.
- If the originating list or detail screen has a separate `действия` message, delete that message as soon as the flow starts. During the flow, only the single prompt message should remain.
- Keep `←` visible on every flow step, including type selection, date selection, text input, and confirmation.
- Cancellation discards temporary values and restores the original message without saving. Successful completion replaces the flow message with the refreshed originating destination.
- Ordinary navigation callbacks remain distinct from the flow-cancellation callback.
- For an optional description, `🚫` clears the description; it is an action button, not text the user has to type.


## Notification pauses

Global notification settings and task details use the same pause choices and labels: «до конца дня», «до конца недели», and «бессрочно». «До конца недели» resumes at the next Monday boundary using the configured period-start time and time zone. A task pause affects only that task. Paused tasks disappear from the current-task list and reminder messages, remain visible in their category with a pause marker, and can be resumed from task details. Confirm before applying a permanent pause to one task.

Task details show the next expected notification date and time in the configured time zone and do not display a separate paused/unpaused message. When no future notification is scheduled, show «нет».