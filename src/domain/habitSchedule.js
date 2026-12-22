import { dateKey, offsetDate, weekday } from './calendar.js'

export const periods = ['Cualquier hora', 'Mañana', 'Tarde', 'Noche']
export const parseKey = key => new Date(key + 'T12:00:00')
export const monday = date => dateKey(offsetDate(date, -weekday(date)))
export const shift = (key, days) => dateKey(offsetDate(parseKey(key), days))

export function habitFields(habit, today = dateKey()) {
  const first = [today, ...(habit.dates ?? []), ...(habit.log ?? []).map(item => item.date)].sort()[0]
  return {
    start: first, weekdays: [], once: '', period: periods[0], color: '#c9f179',
    reminder: '', notes: [], focus: [], history: [], challenge: null,
  }
}

export function rule(h) {
  const { weekdays, once, weeklyTarget, dailyTarget, step, unit } = h
  return { weekdays, once, weeklyTarget, dailyTarget, step, unit }
}

export function ruleAt(h, key) {
  return h.history?.find(item => key < item.until) ?? h
}

export function editHabit(h, changes, today = dateKey()) {
  const previous = rule(h)
  if (h.start < today && JSON.stringify(previous) !== JSON.stringify(rule({ ...h, ...changes })) &&
      !h.history.some(item => item.until >= today)) {
    h.history.push({ ...previous, until: today })
  }
  Object.assign(h, changes)
}

export function paused(h, key) {
  return h.challenge?.pauses.some(({ from, until }) => key >= from && (!until || key < until))
}

export function scheduled(h, key, retro = false) {
  if ((!retro || h.challenge) && key < h.start) return false
  if (paused(h, key)) return false
  const r = ruleAt(h, key)
  if (r.once) return r.once === key
  return !r.weekdays?.length || r.weekdays.includes(weekday(parseKey(key)))
}

// Weekly quotas remain flexible until every remaining day is needed.
export function due(h, key) {
  if (!scheduled(h, key)) return false
  const target = ruleAt(h, key).weeklyTarget
  if (!target || h.dates.includes(key)) return true
  const date = parseKey(key)
  const start = monday(date)
  const count = h.dates.filter(k => k >= start && k < key).length
  return target - count >= 7 - weekday(date)
}

export function daySummary(habits, key) {
  const required = habits.filter(h => due(h, key))
  const done = required.filter(h => h.dates.includes(key)).length
  return { done, count: required.length, percent: required.length ? Math.round(100 * done / required.length) : null }
}

export function togglePause(h, today = dateKey()) {
  const pauses = h.challenge.pauses
  const last = pauses.at(-1)
  if (last?.until === '') {
    if (last.from >= today) pauses.pop()
    else last.until = today
  } else {
    const from = h.dates.includes(today) ? shift(today, 1) : today
    pauses.push({ from, until: '' })
  }
}

export const isPaused = h => h.challenge?.pauses.at(-1)?.until === ''
