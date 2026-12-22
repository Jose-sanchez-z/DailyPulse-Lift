import { dateKey, weekday } from './calendar.js'
import { daySummary, monday, parseKey, ruleAt, scheduled, shift } from './habitSchedule.js'

const firstDay = (h, today) => [h.start || today, ...h.dates].sort()[0]
const percent = ([hits, slots]) => slots ? Math.round(100 * hits / slots) : 0

export function habitStats(h, date = new Date()) {
  const today = dateKey(date)
  const week = monday(date)
  const month = today.slice(0, 7)
  const completed = new Set(h.dates)
  const counts = { weekly: [0, 0], monthly: [0, 0], total: [0, 0] }
  let current = 0, best = 0, unit = h.weeklyTarget ? 'semanas' : 'días'
  let group
  function record(end, hits, slots, weekly) {
    for (const [period, tally] of Object.entries(counts)) {
      if (period === 'weekly' && end < week || period === 'monthly' && !end.startsWith(month)) continue
      tally[0] += Math.min(hits, slots)
      tally[1] += slots
    }
    const nextUnit = weekly ? 'semanas' : 'días'
    if (unit !== nextUnit) {
      current = best = 0
      unit = nextUnit
    }
    if (hits >= slots) current++
    else if (end < today && (!weekly || end < week)) current = 0
    best = Math.max(best, current)
  }
  function flush() {
    if (group) record(group.end, group.hits, group.target, true)
    group = null
  }
  for (let key = firstDay(h, today); key <= today; key = shift(key, 1)) {
    const target = ruleAt(h, key).weeklyTarget
    if (group && (!target || weekday(parseKey(key)) === 0)) flush()
    if (!scheduled(h, key)) continue
    const hit = Number(completed.has(key))
    if (!target) record(key, hit, 1, false)
    else {
      group ??= { target, hits: 0 }
      group.end = key
      group.hits += hit
    }
  }
  flush()
  return { current, best, unit, weekly: percent(counts.weekly), monthly: percent(counts.monthly), total: percent(counts.total) }
}

export function challengeProgress(h, today = dateKey()) {
  const count = h.dates.filter(key => key <= today && scheduled(h, key)).length
  const day = Math.min(30, count + 1)
  return { count: Math.min(30, count), day, stage: Math.floor((day - 1) / 10), finished: count >= 30 }
}

export const medals = {
  first: 'Primer paso', three: '3 días', seven: '7 días', twentyOne: '21 días',
  thirty: '30 días', hundred: '100 completados', challenge: 'Primer reto de 30 días', perfect: 'Semana perfecta',
}

export function achievements(habits, today = dateKey()) {
  let perfect = 0, run = 0, best = 0, weekPerfect = false, count = 0, challenge = false
  const first = habits.map(h => firstDay(h, today)).sort()[0]
  for (let key = first; key && key <= today; key = shift(key, 1)) {
    const summary = daySummary(habits, key)
    if (summary.count && summary.done === summary.count) {
      perfect++
      run++
      if (run >= 7) weekPerfect = true
    } else {
      run = 0
      if (summary.count && key < today) perfect = 0
    }
  }
  for (const h of habits) {
    count += h.dates.filter(key => key <= today && scheduled(h, key)).length
    if (h.challenge && challengeProgress(h, today).finished) challenge = true
    const stats = habitStats(h, parseKey(today))
    if (stats.unit === 'días') best = Math.max(best, stats.best)
  }
  const earned = { first: count > 0, three: best >= 3, seven: best >= 7, twentyOne: best >= 21,
    thirty: best >= 30, hundred: count >= 100, challenge, perfect: weekPerfect }
  return { perfect, earned: Object.keys(earned).filter(id => earned[id]) }
}
