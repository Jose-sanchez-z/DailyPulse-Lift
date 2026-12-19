import { dateKey, offsetDate, streak, weekday } from './calendar.js'

export const defaultHabitFields = {
  weeklyTarget: 0,
  dailyTarget: 0,
  unit: '',
  step: 1,
  log: [],
}

export const habitIconsList = ['water', 'movement', 'sleep', 'reading', 'focus', 'nutrition']

export function makeHabit(name = '', extra = {}) {
  return {
    id: crypto.randomUUID(),
    name,
    icon: 'water',
    goal: '',
    dates: [],
    ...defaultHabitFields,
    ...extra,
  }
}

export const parseKey = key => new Date(`${key}T12:00:00`)

export function habitAmount(habit, key) {
  return habit.log?.find(entry => entry.date === key)?.amount ?? 0
}

export function habitDone(habit, key) {
  return habit.dates.includes(key)
}

export function habitProgress(habit, key) {
  const target = Number(habit.dailyTarget) || 0
  const value = habitAmount(habit, key)
  const done = habitDone(habit, key)
  return {
    target,
    value,
    step: Number(habit.step) || 1,
    unit: habit.unit || '',
    done,
    percent: target > 0 ? Math.min(100, Math.round(100 * value / target)) : (done ? 100 : 0),
  }
}

export function addHabitAmount(habit, key, delta) {
  const step = Number(habit.step) || 1
  const target = Number(habit.dailyTarget) || 0
  const current = habitAmount(habit, key)
  const next = Math.max(0, Math.round((current + (delta ?? step)) * 100) / 100)
  const log = (habit.log ?? []).filter(entry => entry.date !== key)
  if (next > 0) log.push({ date: key, amount: next })
  habit.log = log.sort((a, b) => a.date.localeCompare(b.date))
  const dates = habit.dates.filter(date => date !== key)
  if (target > 0 && next >= target) dates.push(key)
  habit.dates = dates.sort()
  return next
}

export function toggleHabit(habit, key) {
  const target = Number(habit.dailyTarget) || 0
  if (target > 0) {
    if (habit.dates.includes(key)) {
      habit.dates = habit.dates.filter(date => date !== key)
      habit.log = (habit.log ?? []).filter(entry => entry.date !== key)
    } else {
      habit.log = [...(habit.log ?? []).filter(entry => entry.date !== key), { date: key, amount: target }]
        .sort((a, b) => a.date.localeCompare(b.date))
      habit.dates = [...habit.dates, key].sort()
    }
    return
  }
  const index = habit.dates.indexOf(key)
  if (index >= 0) habit.dates.splice(index, 1)
  else habit.dates.push(key)
}

function bestDailyStreak(dates) {
  const days = [...new Set(dates)].sort()
  let best = 0
  let run = 0
  let previous = null
  for (const key of days) {
    const current = parseKey(key)
    if (previous && Math.round((current - previous) / 86400000) === 1) run++
    else run = 1
    previous = current
    best = Math.max(best, run)
  }
  return best
}

export function weekStart(date) {
  return offsetDate(date, -weekday(date))
}

function weekCounts(dates) {
  const counts = new Map()
  for (const key of dates) {
    const start = dateKey(weekStart(parseKey(key)))
    counts.set(start, (counts.get(start) ?? 0) + 1)
  }
  return counts
}

function bestWeeklyStreak(counts, target) {
  const weeks = [...counts.entries()].filter(([, count]) => count >= target)
    .map(([key]) => parseKey(key)).sort((a, b) => a - b)
  let best = 0
  let run = 0
  let previous = null
  for (const current of weeks) {
    if (previous && Math.round((current - previous) / 86400000) === 7) run++
    else run = 1
    previous = current
    best = Math.max(best, run)
  }
  return best
}

function weekCompliance(habit, today, target) {
  const start = weekStart(today)
  const startKey = dateKey(start)
  const endKey = dateKey(offsetDate(start, 6))
  const count = habit.dates.filter(key => key >= startKey && key <= endKey).length
  return Math.min(100, Math.round(100 * count / target))
}

function monthCompliance(habit, today, slots) {
  const prefix = dateKey(today).slice(0, 7)
  const count = habit.dates.filter(key => key.startsWith(prefix)).length
  return Math.min(100, Math.round(100 * count / slots))
}

export function habitStats(habit, today = new Date()) {
  const perWeek = Number(habit.weeklyTarget) || 0
  const daysInMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate()
  if (perWeek > 0) {
    const counts = weekCounts(habit.dates)
    let cursor = weekStart(today)
    if ((counts.get(dateKey(cursor)) ?? 0) < perWeek) cursor = offsetDate(cursor, -7)
    let current = 0
    while ((counts.get(dateKey(cursor)) ?? 0) >= perWeek) {
      current++
      cursor = offsetDate(cursor, -7)
    }
    const best = bestWeeklyStreak(counts, perWeek)
    const slots = Math.max(1, Math.round(perWeek * daysInMonth / 7))
    return {
      current, best, unit: 'semanas', weekly: weekCompliance(habit, today, perWeek),
      monthly: monthCompliance(habit, today, slots),
    }
  }
  return {
    current: streak(habit.dates, today),
    best: Math.max(bestDailyStreak(habit.dates), streak(habit.dates, today)),
    unit: 'días',
    weekly: weekCompliance(habit, today, 7),
    monthly: monthCompliance(habit, today, daysInMonth),
  }
}

export function habitHeatmap(habit, today = new Date(), days = 90) {
  return Array.from({ length: days }, (_, index) => {
    const date = offsetDate(today, index - days + 1)
    const key = dateKey(date)
    return { key, done: habit.dates.includes(key), label: date.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) }
  })
}

export function weeklyAdherence(routines, sessions, today = new Date()) {
  const start = weekStart(today)
  const planned = [...new Set(routines.flatMap(routine => routine.days.map(day => day.weekday)))]
  const trained = new Set()
  for (const session of sessions) {
    const date = new Date(session.startedAt)
    const sessionWeek = weekStart(date)
    if (dateKey(sessionWeek) !== dateKey(start)) continue
    trained.add(weekday(date))
  }
  const done = planned.filter(day => trained.has(day)).length
  return {
    done,
    planned: planned.length,
    percent: planned.length ? Math.round(100 * done / planned.length) : 0,
    scheduled: planned,
  }
}

export function averageCompliance(habits, today = new Date()) {
  if (!habits.length) return 0
  const total = habits.reduce((sum, habit) => sum + habitStats(habit, today).weekly, 0)
  return Math.round(total / habits.length)
}
