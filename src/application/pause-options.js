import { COPY } from "../presentation/copy.js";

export function pauseOptionsKeyboard({ pauseToday, pauseForever, back }) {
  return { inline_keyboard: [
    [{ text: COPY.prompts.pauseToday, callback_data: pauseToday }],
    [{ text: COPY.prompts.pauseForever, callback_data: pauseForever }],
    [{ text: COPY.buttons.back, callback_data: back }]
  ] };
}
