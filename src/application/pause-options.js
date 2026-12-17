import { COPY } from "../presentation/copy.js";

export function pauseOptionsKeyboard({ pauseToday, pauseWeek, pauseForever, back }) {
  return { inline_keyboard: [
    [{ text: COPY.prompts.pauseToday, callback_data: pauseToday }],
    [{ text: COPY.prompts.pauseWeek, callback_data: pauseWeek }],
    [{ text: COPY.prompts.pauseForever, callback_data: pauseForever }],
    [{ text: COPY.buttons.back, callback_data: back }]
  ] };
}
