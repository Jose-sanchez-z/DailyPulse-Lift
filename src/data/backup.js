import { dateKey } from '../domain/calendar.js'
import { habitIcons } from './seed.js'
import { modes } from '../domain/workout.js'

const object = value => value && typeof value === 'object' && !Array.isArray(value)
const string = (value, max = 120) => typeof value === 'string' && value.length <= max
const label = value => string(value) && value.trim().length > 0
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max
const stamp = value => integer(value, 0, 8640000000000000)
const list = (value, check) => Array.isArray(value) && value.every(check)
const unique = (items, key) => new Set(items.map(item => item[key])).size === items.length
const validDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  dateKey(new Date(`${value}T12:00:00`)) === value

const validValues = value => object(value) && Number.isFinite(value.weight) && value.weight >= 0 &&
  value.weight <= 9999 && integer(value.amount, 1, 99999)
const validSet = set => validValues(set) && label(set.id) && typeof set.done === 'boolean'
const validExercise = exercise => object(exercise) && label(exercise.id) && label(exercise.exerciseId) &&
  label(exercise.name) && Object.hasOwn(modes, exercise.mode) && integer(exercise.target, 1, 99999) &&
  integer(exercise.setCount, 1, 50) && integer(exercise.rest, 0, 9999)
const validHabit = habit => object(habit) && label(habit.id) && label(habit.name) &&
  Object.hasOwn(habitIcons, habit.icon) && string(habit.goal) && list(habit.dates, validDate) &&
  new Set(habit.dates).size === habit.dates.length
const validDay = day => object(day) && integer(day.weekday, 0, 6) && label(day.name) &&
  list(day.exercises, validExercise) && day.exercises.length > 0 && unique(day.exercises, 'id')
const validRoutine = routine => object(routine) && label(routine.id) && label(routine.name) &&
  list(routine.days, validDay) && routine.days.length > 0 && unique(routine.days, 'weekday')

const validWorkout = workout => object(workout) && label(workout.id) && label(workout.routineName) &&
  label(workout.dayName) && stamp(workout.startedAt) && list(workout.exercises, exercise =>
    validExercise(exercise) && list(exercise.sets, validSet) && exercise.sets.length > 0 &&
    unique(exercise.sets, 'id')) && workout.exercises.length > 0 && unique(workout.exercises, 'id')
const validSession = session => validWorkout(session) && stamp(session.endedAt) &&
  session.endedAt >= session.startedAt && string(session.notes, 2000) &&
  session.exercises.every(exercise => exercise.sets.every(set => set.done))
const validDraft = draft => validWorkout(draft) &&
  (draft.restEndsAt === null || stamp(draft.restEndsAt)) &&
  list(draft.alerts, alert => string(alert, 512)) && draft.exercises.every(exercise =>
    list(exercise.previous, validValues) && integer(exercise.previousOffset, 0, Number.MAX_SAFE_INTEGER))

export function validateState(state) {
  if (!object(state) || state.version !== 1) throw new Error('Esta versión del respaldo no es compatible.')
  if (!integer(state.revision, 0, Number.MAX_SAFE_INTEGER - 1) ||
    !list(state.habits, validHabit) || !unique(state.habits, 'id') ||
    !list(state.routines, validRoutine) || !unique(state.routines, 'id') ||
    !list(state.sessions, validSession) || !unique(state.sessions, 'id') ||
    (state.active !== null && (!validDraft(state.active) || state.sessions.some(s => s.id === state.active.id)))) {
    throw new Error('El respaldo contiene datos incompletos o inválidos.')
  }
  const { version, revision, habits, routines, sessions, active } = state
  return { version, revision, habits, routines, sessions, active }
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
