export const modes = {
  weight: { label: 'Peso + Reps', unit: 'kg', target: 'Repeticiones' },
  reps: { label: 'Solo Reps', unit: 'reps', target: 'Repeticiones' },
  time: { label: 'Tiempo (segundos)', unit: 's', target: 'Segundos' },
}

export const statuses = {
  above: 'Superado',
  equal: 'Igualado',
  below: 'Por debajo',
  first: 'Primera referencia',
}

export const recordLabels = {
  volume: 'Volumen', epley: '1RM estimado', reps: 'Reps totales',
  bestReps: 'Mejor serie', time: 'Tiempo total', bestTime: 'Mejor serie',
}

export const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 2 })
export const round = value => Math.round(value * 100) / 100
export const exerciseKey = exercise => `${exercise.exerciseId}:${exercise.mode}`
export const id = () => crypto.randomUUID()

export function clock(seconds) {
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60]
  if (seconds >= 3600) parts.unshift(Math.floor(seconds / 3600))
  return parts.map(value => String(value).padStart(2, '0')).join(':')
}

export function describeSet(set, mode) {
  return mode === 'weight' ? `${number.format(set.weight)} kg × ${set.amount}` :
    `${set.amount} ${modes[mode].unit}`
}

export function exerciseStats(mode, sets) {
  let total = 0
  let best = 0
  for (const { weight, amount } of sets) {
    total += mode === 'weight' ? weight * amount : amount
    const peak = mode === 'weight' ? weight * (1 + amount / 30) : amount
    best = Math.max(best, peak)
  }
  const metric = mode === 'weight' ? 'volume' : mode
  const peakMetric = { weight: 'epley', reps: 'bestReps', time: 'bestTime' }[mode]
  return { total: round(total), best: round(best), metrics: { [metric]: round(total), [peakMetric]: round(best) } }
}

export function groupedExercises(exercises) {
  const groups = new Map()
  for (const exercise of exercises) {
    const key = exerciseKey(exercise)
    if (!groups.has(key)) groups.set(key, { ...exercise, sets: [] })
    groups.get(key).sets.push(...exercise.sets.filter(set => set.done))
  }
  return [...groups.values()].filter(exercise => exercise.sets.length)
}

export function evaluate(exercises, latest, records) {
  return groupedExercises(exercises).map(exercise => {
    const key = exerciseKey(exercise)
    const stats = exerciseStats(exercise.mode, exercise.sets)
    const previous = latest.get(key)
    const delta = previous ? round(stats.total - previous.stats.total) : null
    const deltaBest = previous ? round(stats.best - previous.stats.best) : null
    const status = delta === null ? 'first' : delta > 0 ? 'above' : delta < 0 ? 'below' : 'equal'
    const marks = Object.entries(stats.metrics)
      .filter(([metric, value]) => value > (records.get(key)?.metrics[metric]?.value ?? 0))
      .map(([metric, value]) => ({ metric, value, improved: Boolean(records.get(key)?.metrics[metric]) }))
    return { ...exercise, key, stats, delta, deltaBest, status, marks }
  })
}

export function projectHistory(sessions) {
  const latest = new Map()
  const records = new Map()
  const summaries = new Map()
  for (const session of sessions) {
    const exercises = evaluate(session.exercises, latest, records)
    const totals = { weight: 0, reps: 0, time: 0 }
    for (const exercise of exercises) {
      latest.set(exercise.key, exercise)
      totals[exercise.mode] = round(totals[exercise.mode] + exercise.stats.total)
      const current = records.get(exercise.key)
      const metrics = { ...current?.metrics }
      for (const mark of exercise.marks) metrics[mark.metric] = { value: mark.value, sessionId: session.id }
      if (Object.keys(metrics).length) {
        records.set(exercise.key, { name: exercise.name, mode: exercise.mode, metrics })
      }
    }
    summaries.set(session.id, { exercises, totals })
  }
  return { latest, records, summaries }
}

export function newSet(exercise, previous) {
  return {
    id: id(),
    weight: previous?.weight ?? 0,
    amount: previous?.amount ?? exercise.target,
    done: false,
  }
}

export function createWorkout(plan, day, latest, startedAt = Date.now()) {
  const offsets = new Map()
  const exercises = day.exercises.map(exercise => {
    const key = exerciseKey(exercise)
    const previous = latest.get(key)?.sets ?? []
    const offset = offsets.get(key) ?? 0
    offsets.set(key, offset + exercise.setCount)
    return {
      ...exercise,
      previous: previous.map(({ weight, amount }) => ({ weight, amount })),
      previousOffset: offset,
      sets: Array.from({ length: exercise.setCount }, (_, i) => newSet(exercise, previous[offset + i])),
    }
  })
  return { id: id(), routineName: plan.name, dayName: day.name, startedAt, restEndsAt: null, alerts: [], exercises }
}

export function completeWorkout(active, endedAt = Date.now()) {
  const exercises = active.exercises.map(({ previous, previousOffset, sets, ...exercise }) => ({
    ...exercise, sets: sets.filter(set => set.done),
  })).filter(exercise => exercise.sets.length)
  if (!exercises.length) throw new Error('Completa al menos una serie antes de finalizar.')
  return {
    id: active.id, routineName: active.routineName, dayName: active.dayName,
    startedAt: active.startedAt, endedAt: Math.max(active.startedAt, endedAt), notes: '', exercises,
  }
}
