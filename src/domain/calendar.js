export const weekdays = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']

export function dateKey(date = new Date()) {
  const two = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export function offsetDate(date, days) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days, 12)
}

export function weekday(date) {
  return (date.getDay() + 6) % 7
}

export function streak(dates, today = new Date()) {
  const completed = new Set(dates)
  let cursor = completed.has(dateKey(today)) ? today : offsetDate(today, -1)
  let count = 0
  while (completed.has(dateKey(cursor))) {
    count++
    cursor = offsetDate(cursor, -1)
  }
  return count
}
