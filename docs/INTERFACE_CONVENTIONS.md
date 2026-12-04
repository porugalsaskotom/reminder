# Interface conventions

## Empty optional value

The icon-only symbol `🚫` means **leave this optional field empty**.

- Use the symbol as an inline-button label without accompanying text.
- Selecting it skips the current optional field and continues the flow.
- Store the field as an empty value using that field's normal representation (for task descriptions, an empty string).
- The symbol means “leave empty”, not “delete or clear an already saved value”.
- Use it consistently anywhere the bot asks for a value that is allowed to be empty.
- Do not require users to type a word or punctuation mark to skip an optional field.

For new task creation, the description prompt accepts typed text or the `🚫` button. Selecting the button creates the task with an empty description.
