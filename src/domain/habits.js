import { habitFields, ruleAt } from './habitSchedule.js'
import { habitStats } from './habitStatistics.js'
export { habitStats }
import { dateKey, offsetDate, weekday } from './calendar.js'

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
    ...habitFields(extra),
    ...extra,
  }
}

export { parseKey } from './habitSchedule.js'

export function habitAmount(habit, key) {
  return habit.log?.find(entry => entry.date === key)?.amount ?? 0
}

export function habitDone(habit, key) {
  return habit.dates.includes(key)
}

export function habitProgress(habit, key) {
  const target = Number(ruleAt(habit, key).dailyTarget) || 0
  const value = habitAmount(habit, key)
  const done = habitDone(habit, key)
  return {
    target,
    value,
    step: Number(ruleAt(habit, key).step) || 1,
    unit: ruleAt(habit, key).unit || '',
    done,
    percent: target > 0 ? Math.min(100, Math.round(100 * value / target)) : (done ? 100 : 0),
  }
}

export function addHabitAmount(habit, key, delta) {
  const step = Number(ruleAt(habit, key).step) || 1
  const target = Number(ruleAt(habit, key).dailyTarget) || 0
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
  const target = Number(ruleAt(habit, key).dailyTarget) || 0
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

export function weekStart(date) {
  return offsetDate(date, -weekday(date))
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
