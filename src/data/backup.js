import { periods } from '../domain/habitSchedule.js'
import { medals } from '../domain/habitStatistics.js'
import { challenges } from './habitCatalog.js'
import { dateKey } from '../domain/calendar.js'
import { skillDefinitions } from '../domain/calisthenics.js'
import { defaultMuscleGroup, modes, muscleGroups, setTypes } from '../domain/workout.js'
import { habitIcons } from './seed.js'
import { CURRENT_VERSION, migrateState } from './migrations.js'

const object = value => value && typeof value === 'object' && !Array.isArray(value)
const string = (value, max = 120) => typeof value === 'string' && value.length <= max
const label = value => string(value) && value.trim().length > 0
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max
const finite = (value, min, max) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
const stamp = value => integer(value, 0, 8640000000000000)
const list = (value, check) => Array.isArray(value) && value.every(check)
const unique = (items, key) => new Set(items.map(item => item[key])).size === items.length
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  dateKey(new Date(`${value}T12:00:00`)) === value

const invalid = () => { throw new Error('El respaldo contiene datos incompletos o inválidos.') }
const array = value => { if (!Array.isArray(value)) invalid(); return value }

const validValues = value => object(value) && Number.isFinite(value.weight) && value.weight >= 0 &&
  value.weight <= 9999 && integer(value.amount, 1, 99999)
const validSet = set => validValues(set) && label(set.id) && typeof set.done === 'boolean' &&
  Object.hasOwn(setTypes, set.type) && (set.rpe === null || integer(set.rpe, 1, 10)) &&
  (set.tut === null || integer(set.tut, 0, 9999))
const validExercise = exercise => object(exercise) && label(exercise.id) && label(exercise.exerciseId) &&
  label(exercise.name) && Object.hasOwn(modes, exercise.mode) && integer(exercise.target, 1, 99999) &&
  integer(exercise.setCount, 1, 50) && integer(exercise.rest, 0, 9999) &&
  muscleGroups.includes(exercise.muscleGroup) &&
  (exercise.progressionId === null || label(exercise.progressionId)) &&
  integer(exercise.level, 0, 999)
const validHabit = habit => object(habit) && label(habit.id) && label(habit.name) &&
  Object.hasOwn(habitIcons, habit.icon) && string(habit.goal) && list(habit.dates, validDate) &&
  new Set(habit.dates).size === habit.dates.length && integer(habit.weeklyTarget, 0, 7) &&
  finite(habit.dailyTarget, 0, 99999) && string(habit.unit, 20) && finite(habit.step, 0.01, 99999) &&
  list(habit.log, entry => object(entry) && validDate(entry.date) && finite(entry.amount, 0, 999999)) &&
  unique(habit.log, 'date')
const validDay = day => object(day) && integer(day.weekday, 0, 6) && label(day.name) &&
  list(day.exercises, validExercise) && day.exercises.length > 0 && unique(day.exercises, 'id')
const validRoutine = routine => object(routine) && label(routine.id) && label(routine.name) &&
  list(routine.days, validDay) && routine.days.length > 0 && unique(routine.days, 'weekday')
const validBodyweight = entry => object(entry) && validDate(entry.date) && finite(entry.kg, 1, 999)
const validMaxReps = entry => object(entry) && label(entry.id) && validDate(entry.date) &&
  label(entry.name) && integer(entry.reps, 1, 9999)

export function normalizeSet(set) {
  if (!object(set)) invalid()
  const normalized = {
    id: set.id, weight: set.weight, amount: set.amount, done: set.done,
    type: set.type ?? 'normal', rpe: set.rpe ?? null, tut: set.tut ?? null,
  }
  if (!validSet(normalized)) invalid()
  return normalized
}

export function normalizeExercise(exercise) {
  if (!object(exercise)) invalid()
  const normalized = {
    id: exercise.id, exerciseId: exercise.exerciseId, name: exercise.name, mode: exercise.mode,
    target: exercise.target, setCount: exercise.setCount, rest: exercise.rest,
    muscleGroup: exercise.muscleGroup ?? defaultMuscleGroup,
    progressionId: exercise.progressionId ?? null,
    level: exercise.level ?? 0,
  }
  if (!validExercise(normalized)) invalid()
  return normalized
}

function normalizeSuggestion(suggestion) {
  if (suggestion === null || suggestion === undefined) return null
  if (!object(suggestion) || !finite(suggestion.weight, 0, 9999) || !integer(suggestion.amount, 1, 99999) ||
    !['increase', 'maintain', 'decrease'].includes(suggestion.kind)) invalid()
  return { weight: suggestion.weight, amount: suggestion.amount, kind: suggestion.kind }
}

function normalizeSets(sets) {
  const normalized = array(sets).map(normalizeSet)
  if (!normalized.length || !unique(normalized, 'id')) invalid()
  return normalized
}

function normalizeSessionExercise(exercise) {
  const base = normalizeExercise(exercise)
  return { ...base, sets: normalizeSets(exercise.sets).map(set => ({ ...set })) }
}

function normalizeWorkoutFields(workout) {
  if (!object(workout) || !label(workout.id) || !label(workout.routineName) || !label(workout.dayName) ||
    !stamp(workout.startedAt)) invalid()
  return { id: workout.id, routineName: workout.routineName, dayName: workout.dayName, startedAt: workout.startedAt }
}

export function normalizeSession(session) {
  const base = normalizeWorkoutFields(session)
  if (!stamp(session.endedAt) || session.endedAt < session.startedAt || !string(session.notes, 2000)) invalid()
  const exercises = array(session.exercises).map(normalizeSessionExercise)
  if (!exercises.length || !unique(exercises, 'id') || !exercises.every(ex =>
    ex.sets.every(set => set.done))) invalid()
  return { ...base, endedAt: session.endedAt, notes: session.notes, exercises }
}

export function normalizeDraft(draft) {
  const base = normalizeWorkoutFields(draft)
  if (!(draft.restEndsAt === null || stamp(draft.restEndsAt))) invalid()
  if (!list(draft.alerts, alert => string(alert, 512))) invalid()
  const exercises = array(draft.exercises).map(exercise => {
    const normalized = normalizeExercise(exercise)
    if (!list(exercise.previous, validValues)) invalid()
    if (!integer(exercise.previousOffset, 0, Number.MAX_SAFE_INTEGER)) invalid()
    const previous = exercise.previous.map(({ weight, amount }) => ({ weight, amount }))
    return {
      ...normalized, previous, previousOffset: exercise.previousOffset,
      sets: normalizeSets(exercise.sets),
      suggestion: normalizeSuggestion(exercise.suggestion),
    }
  })
  if (!exercises.length || !unique(exercises, 'id')) invalid()
  return { ...base, restEndsAt: draft.restEndsAt, alerts: [...draft.alerts], exercises }
}

function validRule(r) {
  return object(r) && list(r.weekdays, n => integer(n, 0, 6)) &&
    new Set(r.weekdays).size === r.weekdays.length && (r.once === '' || validDate(r.once)) &&
    integer(r.weeklyTarget, 0, 7) && [r.once, r.weeklyTarget, r.weekdays.length].filter(Boolean).length <= 1 &&
    finite(r.dailyTarget, 0, 99999) && string(r.unit, 20) && finite(r.step, 0.01, 99999)
}

function habitDetails(h) {
  if (!validRule(h) || !validDate(h.start) || !periods.includes(h.period) ||
    !string(h.color, 7) || !/^#[a-f0-9]{6}$/i.test(h.color) ||
    !(h.reminder === '' || string(h.reminder, 5) && /^([01]\d|2[0-3]):[0-5]\d$/.test(h.reminder)) ||
    !list(h.notes, n => object(n) && validDate(n.date) && string(n.text, 300)) || !unique(h.notes, 'date') ||
    !list(h.focus, f => object(f) && validDate(f.date) && finite(f.seconds, 0, 86400000)) ||
    !list(h.history, r => validRule(r) && validDate(r.until)) ||
    h.history.some((r, i) => i && r.until <= h.history[i - 1].until)) invalid()
  const c = h.challenge
  if (c !== null && (!object(c) || !challenges.some(item => item.id === c.id) ||
    !list(c.pauses, p => object(p) && validDate(p.from) &&
      (p.until === '' || validDate(p.until) && p.until >= p.from)))) invalid()
  const { start, weekdays, once, period, color, reminder, notes, focus, history, challenge } = h
  return structuredClone({ start, weekdays, once, period, color, reminder, notes, focus, history, challenge })
}

function normalizeHabit(habit) {
  if (!object(habit)) invalid()
  const normalized = {
    id: habit.id, name: habit.name, icon: habit.icon, goal: habit.goal, dates: habit.dates,
    weeklyTarget: habit.weeklyTarget ?? 0, dailyTarget: habit.dailyTarget ?? 0,
    unit: habit.unit ?? '', step: habit.step ?? 1, log: habit.log ?? [],
  }
  if (!validHabit(normalized)) invalid()
  return {
    ...normalized, ...habitDetails(habit),
    dates: [...normalized.dates],
    log: normalized.log.map(({ date, amount }) => ({ date, amount })),
  }
}

function normalizeDay(day) {
  if (!object(day)) invalid()
  const exercises = array(day.exercises).map(normalizeExercise)
  if (!exercises.length || !unique(exercises, 'id')) invalid()
  const normalized = { weekday: day.weekday, name: day.name, exercises }
  if (!integer(normalized.weekday, 0, 6) || !label(normalized.name)) invalid()
  return normalized
}

function normalizeRoutine(routine) {
  if (!object(routine)) invalid()
  const days = array(routine.days).map(normalizeDay)
  if (!days.length || !unique(days, 'weekday')) invalid()
  const normalized = { id: routine.id, name: routine.name, days }
  if (!label(normalized.id) || !label(normalized.name)) invalid()
  return normalized
}

function normalizeSettings(settings) {
  if (settings !== undefined && settings !== null && !object(settings)) invalid()
  const value = settings ?? {}
  const lastBackupAt = value.lastBackupAt ?? null
  if (!(lastBackupAt === null || stamp(lastBackupAt))) invalid()
  const bodyweight = array(value.bodyweight ?? []).map(entry => {
    if (!validBodyweight(entry)) invalid()
    return { date: entry.date, kg: Math.round(entry.kg * 100) / 100 }
  })
  if (!unique(bodyweight, 'date')) invalid()
  return { lastBackupAt, bodyweight }
}

function normalizeSkills(skills) {
  const source = skills === undefined || skills === null ? [] : array(skills)
  const map = new Map()
  for (const entry of source) {
    if (!object(entry) || typeof entry.id !== 'string') invalid()
    const definition = skillDefinitions.find(skill => skill.id === entry.id)
    if (!definition || map.has(entry.id)) invalid()
    const level = entry.level ?? 0
    if (!integer(level, 0, definition.levels.length - 1)) invalid()
    const best = array(entry.best ?? []).map(item => {
      if (!object(item) || !integer(item.level, 0, definition.levels.length - 1) ||
        !finite(item.seconds, 0, 99999)) invalid()
      return { level: item.level, seconds: Math.round(item.seconds * 100) / 100 }
    })
    if (!unique(best, 'level')) invalid()
    const history = array(entry.history ?? []).map(item => {
      if (!object(item) || !validDate(item.date) || !integer(item.level, 0, definition.levels.length - 1) ||
        !finite(item.seconds, 0, 99999)) invalid()
      return { date: item.date, level: item.level, seconds: Math.round(item.seconds * 100) / 100 }
    })
    map.set(entry.id, { id: entry.id, level, best: best.sort((a, b) => a.level - b.level), history })
  }
  return skillDefinitions.map(definition => map.get(definition.id) ?? {
    id: definition.id, level: 0, best: [], history: [],
  })
}

function normalizeMaxReps(entries) {
  const normalized = array(entries ?? []).map(entry => {
    if (!validMaxReps(entry)) invalid()
    return { id: entry.id, date: entry.date, name: entry.name, reps: entry.reps }
  })
  if (!unique(normalized, 'id')) invalid()
  return normalized
}

export function validateState(state) {
  if (!object(state) || ![1, 2, CURRENT_VERSION].includes(state.version)) {
    throw new Error('Esta versión del respaldo no es compatible.')
  }
  const migrated = migrateState(state)
  if (!integer(migrated.revision, 0, Number.MAX_SAFE_INTEGER - 1)) invalid()
  const habits = array(migrated.habits).map(normalizeHabit)
  if (!unique(habits, 'id') || !list(migrated.medals, id => typeof id === 'string' && Object.hasOwn(medals, id))) invalid()
  const routines = array(migrated.routines).map(normalizeRoutine)
  if (!unique(routines, 'id')) invalid()
  const sessions = array(migrated.sessions).map(normalizeSession)
  if (!unique(sessions, 'id')) invalid()
  const active = migrated.active === null || migrated.active === undefined ? null : normalizeDraft(migrated.active)
  if (active && sessions.some(session => session.id === active.id)) invalid()
  const settings = normalizeSettings(migrated.settings)
  const skills = normalizeSkills(migrated.skills)
  const maxReps = normalizeMaxReps(migrated.maxReps)
  return {
    version: CURRENT_VERSION,
    revision: migrated.revision,
    medals: [...new Set(migrated.medals)],
    habits,
    routines,
    sessions,
    active,
    settings,
    skills,
    maxReps,
  }
}

export function encodeBackup(state) {
  return JSON.stringify({ app: 'DailyPulse & Lift', exportedAt: new Date().toISOString(), state }, null, 2)
}

export function decodeBackup(text) {
  let backup
  try {
    backup = JSON.parse(text)
  } catch {
    throw new Error('El archivo no contiene JSON válido.')
  }
  if (backup?.app !== 'DailyPulse & Lift') throw new Error('Selecciona un respaldo de DailyPulse & Lift.')
  return validateState(backup.state)
}
