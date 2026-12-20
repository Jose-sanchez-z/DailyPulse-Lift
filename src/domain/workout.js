export const modes = {
  weight: { label: 'Peso + Reps', unit: 'kg', target: 'Repeticiones' },
  reps: { label: 'Solo Reps', unit: 'reps', target: 'Repeticiones' },
  time: { label: 'Tiempo (segundos)', unit: 's', target: 'Segundos' },
  lastre: { label: 'Peso corporal + lastre', unit: 'kg', target: 'Repeticiones' },
  assisted: { label: 'Asistido (banda/contrapeso)', unit: 'kg', target: 'Repeticiones' },
}

export const loadModes = new Set(['weight', 'lastre', 'assisted'])
export const usesLoad = mode => loadModes.has(mode)

export const setTypes = {
  normal: 'Normal',
  warmup: 'Calentamiento',
  failure: 'Al fallo',
}

export const muscleGroups = [
  'pecho', 'espalda', 'hombro', 'bíceps', 'tríceps', 'core', 'pierna', 'glúteo', 'cuerpo completo',
]
export const defaultMuscleGroup = 'cuerpo completo'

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
  if (mode === 'weight') return `${number.format(set.weight)} kg × ${set.amount}`
  if (mode === 'lastre') return `PC + ${number.format(set.weight)} kg × ${set.amount}`
  if (mode === 'assisted') return `${number.format(set.weight)} kg asist. × ${set.amount}`
  return `${set.amount} ${modes[mode].unit}`
}

export const workingSets = sets => sets.filter(set => set.type !== 'warmup')
export const setCounts = set => set.type !== 'warmup'

export function exerciseStats(mode, sets, bodyweight = 0) {
  let total = 0
  let best = 0
  const bw = Number(bodyweight) > 0 ? Number(bodyweight) : 0
  for (const set of workingSets(sets)) {
    const { weight, amount } = set
    if (mode === 'weight') {
      total += weight * amount
      best = Math.max(best, weight * (1 + amount / 30))
    } else if (mode === 'lastre') {
      const load = bw + weight
      total += load * amount
      best = Math.max(best, load * (1 + amount / 30))
    } else if (mode === 'assisted') {
      const load = Math.max(0, bw - weight)
      total += load * amount
      best = Math.max(best, load * (1 + amount / 30))
    } else if (mode === 'time') {
      total += amount
      best = Math.max(best, amount)
    } else {
      total += amount
      best = Math.max(best, amount)
    }
  }
  const metric = usesLoad(mode) ? 'volume' : mode
  const peakMetric = { weight: 'epley', lastre: 'epley', assisted: 'epley', reps: 'bestReps', time: 'bestTime' }[mode]
  return { total: round(total), best: round(best), metrics: { [metric]: round(total), [peakMetric]: round(best) } }
}

export function groupedExercises(exercises) {
  const groups = new Map()
  for (const exercise of exercises) {
    const key = exerciseKey(exercise)
    if (!groups.has(key)) groups.set(key, { ...exercise, sets: [] })
    groups.get(key).sets.push(...exercise.sets.filter(set => set.done && setCounts(set)))
  }
  return [...groups.values()].filter(exercise => exercise.sets.length)
}

export function evaluate(exercises, latest, records, bodyweight = 0) {
  return groupedExercises(exercises).map(exercise => {
    const key = exerciseKey(exercise)
    const stats = exerciseStats(exercise.mode, exercise.sets, bodyweight)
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

function targetMet(sets, target) {
  const working = workingSets(sets)
  return working.length > 0 && working.every(set => set.amount >= target)
}

export function buildSuggestion(planned, previous) {
  if (!previous || !previous.sets?.length) return null
  const snapshots = Array.isArray(previous.recent) && previous.recent.length
    ? previous.recent : [{ sets: previous.sets, target: planned.target }]
  const last = snapshots.at(-1)
  const lastSets = workingSets(last.sets)
  if (!lastSets.length) return null
  const mode = planned.mode
  const target = planned.target
  const met = targetMet(lastSets, target)
  const before = snapshots.length >= 2 ? snapshots.at(-2) : null
  const failedTwice = !met && Boolean(before) && !targetMet(before.sets, target)
  const baseAmount = Math.max(...lastSets.map(set => set.amount))
  const baseWeight = Math.max(...lastSets.map(set => set.weight ?? 0))

  if (usesLoad(mode)) {
    const step = mode === 'assisted' ? -2.5 : 2.5
    if (met) return { weight: round(Math.max(0, baseWeight + step)), amount: target, kind: 'increase' }
    if (failedTwice) return { weight: round(Math.max(0, baseWeight - step)), amount: target, kind: 'decrease' }
    return { weight: round(baseWeight), amount: baseAmount, kind: 'maintain' }
  }
  if (mode === 'time') {
    if (met) return { weight: 0, amount: baseAmount + 5, kind: 'increase' }
    if (failedTwice) return { weight: 0, amount: Math.max(1, baseAmount - 5), kind: 'decrease' }
    return { weight: 0, amount: baseAmount, kind: 'maintain' }
  }
  if (met) return { weight: 0, amount: baseAmount + 1, kind: 'increase' }
  if (failedTwice) return { weight: 0, amount: Math.max(1, baseAmount - 1), kind: 'decrease' }
  return { weight: 0, amount: baseAmount, kind: 'maintain' }
}

export function suggestionText(suggestion, mode) {
  if (!suggestion) return ''
  return describeSet(suggestion, mode)
}

export function projectHistory(sessions, bodyweight = []) {
  const latest = new Map()
  const records = new Map()
  const summaries = new Map()
  const recent = new Map()
  for (const session of sessions) {
    const bw = sessionBodyweight(bodyweight, session)
    const exercises = evaluate(session.exercises, latest, records, bw)
    const totals = { weight: 0, reps: 0, time: 0, lastre: 0, assisted: 0 }
    for (const exercise of exercises) {
      const snapshots = recent.get(exercise.key) ?? []
      snapshots.push({
        sets: exercise.sets.map(({ weight, amount }) => ({ weight, amount })),
        target: exercise.target,
      })
      const kept = snapshots.slice(-6)
      recent.set(exercise.key, kept)
      latest.set(exercise.key, { ...exercise, recent: kept })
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

export function latestBodyweight(bodyweight = []) {
  let best = null
  for (const entry of bodyweight) {
    if (!Number.isFinite(entry?.kg) || entry.kg <= 0) continue
    if (!best || entry.date >= best.date) best = entry
  }
  return best?.kg ?? null
}

export function bodyweightOn(bodyweight, timestamp) {
  if (!Array.isArray(bodyweight) || !bodyweight.length) return 0
  const key = dateKeyFromTimestamp(timestamp)
  let best = null
  for (const entry of bodyweight) {
    if (!Number.isFinite(entry?.kg) || entry.kg <= 0) continue
    if (entry.date <= key && (!best || entry.date >= best.date)) best = entry
  }
  return best?.kg ?? 0
}

function sessionBodyweight(bodyweight, session) {
  if (typeof bodyweight === 'number') return bodyweight
  return bodyweightOn(bodyweight, session.startedAt)
}

function dateKeyFromTimestamp(timestamp) {
  const date = new Date(timestamp)
  const two = value => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`
}

export function relativeStrength(oneRm, bodyweight) {
  if (!Number.isFinite(oneRm) || !Number.isFinite(bodyweight) || bodyweight <= 0) return null
  return round(oneRm / bodyweight)
}

export function newSet(exercise, previous) {
  return {
    id: id(),
    weight: previous?.weight ?? 0,
    amount: previous?.amount ?? exercise.target,
    done: false,
    type: 'normal',
    rpe: null,
    tut: null,
  }
}

export function createWorkout(plan, day, latest, startedAt = Date.now(), bodyweight = 0) {
  const offsets = new Map()
  const exercises = day.exercises.map(exercise => {
    const key = exerciseKey(exercise)
    const entry = latest.get(key)
    const previous = entry?.sets ?? []
    const offset = offsets.get(key) ?? 0
    offsets.set(key, offset + exercise.setCount)
    const suggestion = buildSuggestion(exercise, entry)
    return {
      ...exercise,
      previous: previous.map(({ weight, amount }) => ({ weight, amount })),
      previousOffset: offset,
      sets: Array.from({ length: exercise.setCount }, (_, i) => newSet(exercise, previous[offset + i])),
      suggestion,
    }
  })
  return { id: id(), routineName: plan.name, dayName: day.name, startedAt, restEndsAt: null, alerts: [], exercises }
}

export function completeWorkout(active, endedAt = Date.now()) {
  const exercises = active.exercises.map(({ previous, previousOffset, suggestion, sets, ...exercise }) => ({
    ...exercise, sets: sets.filter(set => set.done),
  })).filter(exercise => exercise.sets.length)
  const hasWorking = exercises.some(exercise => exercise.sets.some(setCounts))
  if (!exercises.length || !hasWorking) throw new Error('Completa al menos una serie antes de finalizar.')
  return {
    id: active.id, routineName: active.routineName, dayName: active.dayName,
    startedAt: active.startedAt, endedAt: Math.max(active.startedAt, endedAt), notes: '', exercises,
  }
}

// Progress is per occurrence in the routine, including warmups and extra sets.
export function workoutPosition(active) {
  let exerciseIndex = -1
  let setIndex = -1
  let completedSets = 0
  let totalSets = 0
  active.exercises.forEach((exercise, index) => {
    exercise.sets.forEach((set, i) => {
      totalSets++
      if (set.done) completedSets++
      else if (exerciseIndex === -1) {
        exerciseIndex = index
        setIndex = i
      }
    })
  })
  return { exerciseIndex, setIndex, completedSets, totalSets, finished: exerciseIndex === -1 }
}

export function exerciseStatus(exercise) {
  if (exercise.sets.every(set => set.done)) return 'completado'
  return exercise.sets.some(set => set.done) ? 'en curso' : 'pendiente'
}

export function restState(active, now) {
  const remaining = active.restEndsAt == null ? 0 : Math.max(0, Math.ceil((active.restEndsAt - now) / 1000))
  return { resting: remaining > 0, remaining }
}

// An explicit position also works after the set has been checked, during rest.
export function nextUp(active, position = workoutPosition(active)) {
  const { exerciseIndex, setIndex } = position
  const exercise = active.exercises[exerciseIndex]
  if (!exercise) return null
  const next = exercise.sets.findIndex((set, i) => i > setIndex && !set.done)
  if (next !== -1) {
    const { weight, amount } = exercise.sets[next]
    return { type: 'set', setIndex: next, weight, amount }
  }
  const following = active.exercises.find((item, i) => i > exerciseIndex && item.sets.some(set => !set.done))
  return following ? { type: 'exercise', name: following.name } : null
}
