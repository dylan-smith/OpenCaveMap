// What a survey date field says when its date is partly typed. Such a field holds no value, as a blank one doesn't, so
// the screens that have one ask the field itself and say this, where sending it would save no survey date.
export const incompleteDateMessage =
  'Survey date must have a day, month and year, or be left blank.'
