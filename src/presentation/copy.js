export const COPY = {
  menu: {
    current: "текущие",
    categories: "все задачи",
    new: "новая задача",
    once: "ежеразовые",
    daily: "ежедневные",
    monthly: "ежемесячные",
    yearly: "ежегодные",
    irregular: "ежекогдашние",
    manual: "ежегибкие",
    settings: "настройки"
  },
  months: ["январь", "февраль", "март", "апрель", "май", "июнь", "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"],
  buttons: {
    back: "←", add: "добавить", tasks: "задачи", today: "сегодня", setDate: "задать дату",
    settings: "⚙️ настройки", editName: "✏️ название",
    editDescription: "✏️ описание", endDate: "срок", delete: "🗑 удалить",
    confirmDelete: "точно", confirmPauseForever: "да, приостановить", pause: "Ⅱ", resume: "▶",
    interval: "интервал", time: "время", periodStart: "начало периода",
    timezone: "часовой пояс",
    manualSetNextDate: "назначить следующую дату", manualNoRepeat: "не повторять", manualEditDate: "✏️ дата"
  },
  prompts: {
    chooseTaskType: "какую задачу создать?", onceStartDate: "когда начать задачу?",
    manualNextDate: "когда в следующий раз показать задачу?",
    chooseMonthDay: "выбери число месяца", chooseMonth: "выбери месяц",
    chooseYear: "выбери год", chooseDay: "выбери день",
    chooseYearDay: "выбери день месяца", recurrenceUnit: "как часто повторять задачу?",
    taskName: "напиши название задачи",
    editTaskName: "напиши новое название задачи",
    editTaskDescription: "напиши новое описание или отправь - чтобы удалить его",
    deleteTask: text => "точно удалить задачу «" + text + "»?",
    pause: "на сколько приостановить уведомления?", pauseToday: "до конца дня",
    pauseWeek: "до конца недели",
    pauseForever: "бессрочно",
    pauseTaskForever: text => "уверены, что хотите бессрочно приостановить уведомления по задаче «" + text + "»?\n\nих можно будет возобновить в любой момент",
    interval: "напиши интервал в формате чч:мм",
    hours: "напиши время уведомлений в формате чч:мм-чч:мм",
    reset: "напиши время начала периода в формате чч:мм",
    timezone: "напиши смещение utc в формате +чч:мм или -чч:мм",
    chooseTaskToDelete: "выбери задачу для удаления",
    skipWord: "пропустить", endNone: "без срока",
    taskEndTime: "введи время окончания в формате чч:мм"
  },
  validation: {
    nameTooLong: "название слишком длинное, попробуй короче",
    taskNameRequired: "название не может быть пустым, напиши его ещё раз",
    taskCreationFailed: "не получилось создать задачу, попробуй ещё раз или вернись назад",
    descriptionTooLong: "описание слишком длинное, попробуй короче",
    invalidInterval: "формат интервала: чч:мм",
    invalidEndTime: "неверное время. используй формат чч:мм",
    invalidEndDate: "срок окончания должен быть в будущем",
    invalidHours: "формат времени: чч:мм-чч:мм",
    invalidReset: "неверный формат. используй чч:мм",
    invalidTimezone: "неверный формат. используй +чч:мм или -чч:мм (от -12:00 до +14:00)",
    recurrenceValue: "введи целое число от 1 до 100000",
    recurrenceAmount: unit => "сколько " + unit + "? напиши целое число"
  },
  settings: {
    nextReminder: "следующее уведомление: ",
    reminderInterval: "\nинтервал уведомлений: ",
    reminderHours: "\nвремя уведомлений: ",
    periodStart: "\nвремя начала периода: ",
    timezone: "\nчасовой пояс: ",
    none: "нет", paused: "пауза", pausedUntilTomorrow: "пауза до завтра",
    pausedUntilWeek: "пауза до понедельника",
    notCalculated: "не рассчитано"
  },
  recurrence: {
    units: { day: "дней", week: "недель", month: "месяцев", year: "лет" },
    intervalForms: {
      day: ["день", "дня", "дней"],
      week: ["неделю", "недели", "недель"],
      month: ["месяц", "месяца", "месяцев"],
      year: ["год", "года", "лет"]
    },
    once: { day: "раз в день", week: "раз в неделю", month: "раз в месяц", year: "раз в год" }
  }
};

export function recurrenceLabel(recurrence) {
  const value = recurrence.value;
  const forms = COPY.recurrence.intervalForms[recurrence.unit];
  if (value === 1) return COPY.recurrence.once[recurrence.unit];
  const form = value % 10 === 1 && value % 100 !== 11 ? forms[0] :
    value % 10 >= 2 && value % 10 <= 4 && (value % 100 < 12 || value % 100 > 14) ? forms[1] : forms[2];
  return "раз в " + value + " " + form;
}
