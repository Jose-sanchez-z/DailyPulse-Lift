import { dateKey, offsetDate, weekday } from './calendar.js'
import {
  bodyweightOn, exerciseKey, exerciseStats, modes, round, usesLoad, workingSets,
} from './workout.js'

function exerciseEntries(sessions, bodyweight = []) {
  const map = new Map()
  for (const session of sessions) {
    const bw = typeof bodyweight === 'number' ? bodyweight : bodyweightOn(bodyweight, session.startedAt)
    for (const exercise of session.exercises) {
      const sets = workingSets(exercise.sets).filter(set => set.done)
      if (!sets.length) continue
      const key = exerciseKey(exercise)
      const stats = exerciseStats(exercise.mode, sets, bw)
      const list = map.get(key) ?? []
      list.push({
        sessionId: session.id,
        startedAt: session.startedAt,
        name: exercise.name,
        mode: exercise.mode,
        muscleGroup: exercise.muscleGroup ?? 'cuerpo completo',
        sets,
        stats,
      })
      map.set(key, list)
    }
  }
  for (const list of map.values()) list.sort((a, b) => a.startedAt - b.startedAt)
  return map
}

export function exerciseLibrary(sessions) {
  const map = new Map()
  for (const session of sessions) {
    for (const exercise of session.exercises) {
      const key = exerciseKey(exercise)
      if (!map.has(key)) map.set(key, { key, name: exercise.name, mode: exercise.mode })
    }
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'))
}

export function exerciseSeries(sessions, key, bodyweight = []) {
  const entries = exerciseEntries(sessions, bodyweight).get(key) ?? []
  return entries.map(entry => ({
    key,
    date: entry.startedAt,
    label: new Date(entry.startedAt).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }),
    name: entry.name,
    mode: entry.mode,
    total: entry.stats.total,
    best: entry.stats.best,
  }))
}

export function metricLabels(mode) {
  if (usesLoad(mode)) return { primary: '1RM estimado', secondary: 'Volumen', primaryUnit: 'kg', secondaryUnit: 'kg' }
  if (mode === 'time') return { primary: 'Mejor serie', secondary: 'Tiempo total', primaryUnit: 's', secondaryUnit: 's' }
  return { primary: 'Mejor serie', secondary: 'Reps totales', primaryUnit: 'reps', secondaryUnit: 'reps' }
}

export function stagnationReport(sessions, bodyweight = []) {
  const report = new Map()
  for (const [key, entries] of exerciseEntries(sessions, bodyweight)) {
    if (entries.length < 3) continue
    const last = entries.slice(-3)
    const [first, second, third] = last
    const improved =
      second.stats.total > first.stats.total || second.stats.best > first.stats.best ||
      third.stats.total > Math.max(first.stats.total, second.stats.total) ||
      third.stats.best > Math.max(first.stats.best, second.stats.best)
    if (improved) continue
    const bestWeight = Math.max(...entries.at(-1).sets.map(set => set.weight ?? 0))
    const deloadWeight = round(Math.max(0, bestWeight * 0.9))
    report.set(key, {
      key,
      name: third.name,
      mode: third.mode,
      sessions: entries.length,
      bestWeight,
      deloadWeight,
      label: usesLoad(third.mode)
        ? `Descarga sugerida: ${deloadWeight} kg (−10 %)`
        : `Descarga sugerida: −10 % de ${third.mode === 'time' ? 'tiempo' : 'repeticiones'}`,
    })
  }
  return report
}

export function weeklyMuscleSets(sessions, today = new Date(), weeks = 8) {
  const start = offsetDate(today, -weekday(today) - (weeks - 1) * 7)
  const buckets = Array.from({ length: weeks }, (_, index) => ({
    start: dateKey(offsetDate(start, index * 7)),
    label: offsetDate(start, index * 7).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }),
    groups: {},
  }))
  const byKey = new Map(buckets.map(bucket => [bucket.start, bucket]))
  for (const session of sessions) {
    const bucket = byKey.get(dateKey(weekStart(new Date(session.startedAt))))
    if (!bucket) continue
    for (const exercise of session.exercises) {
      const group = exercise.muscleGroup ?? 'cuerpo completo'
      const count = workingSets(exercise.sets).filter(set => set.done).length
      if (!count) continue
      bucket.groups[group] = (bucket.groups[group] ?? 0) + count
    }
  }
  return buckets
}

function weekStart(date) {
  return offsetDate(date, -weekday(date))
}

export function bodyweightSeries(bodyweight = []) {
  return [...bodyweight].sort((a, b) => a.date.localeCompare(b.date)).map(entry => ({
    date: entry.date,
    label: new Date(`${entry.date}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }),
    value: entry.kg,
  }))
}

export function relativeStrengthRecords(records, bodyweight) {
  return [...records.entries()].map(([key, record]) => {
    const oneRm = record.metrics.epley?.value
    if (!oneRm || !bodyweight) return { key, record, relative: null }
    return { key, record, relative: round(oneRm / bodyweight) }
  })
}

export { modes }
