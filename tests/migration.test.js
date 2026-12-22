import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeBackup, validateState } from '../src/data/backup.js'
import { createInitialState } from '../src/data/seed.js'
import { migrateState } from '../src/data/migrations.js'

const v1State = () => ({
  version: 1,
  revision: 3,
  habits: [{ id: 'h1', name: 'Tomar agua', icon: 'water', goal: '2 litros', dates: ['2026-12-01'] }],
  routines: [{
    id: 'r1', name: 'Rutina', days: [{
      weekday: 0, name: 'Empuje',
      exercises: [{ id: 'e1', exerciseId: 'ex1', name: 'Press', mode: 'weight', target: 8, setCount: 3, rest: 90 }],
    }],
  }],
  sessions: [{
    id: 's1', routineName: 'Rutina', dayName: 'Empuje', startedAt: 1000, endedAt: 2000, notes: 'ok',
    exercises: [{
      id: 'e1', exerciseId: 'ex1', name: 'Press', mode: 'weight', target: 8, setCount: 3, rest: 90,
      sets: [{ id: 'set1', weight: 60, amount: 8, done: true }],
    }],
  }],
  active: {
    id: 'a1', routineName: 'Rutina', dayName: 'Empuje', startedAt: 3000, restEndsAt: null, alerts: [],
    exercises: [{
      id: 'e1', exerciseId: 'ex1', name: 'Press', mode: 'weight', target: 8, setCount: 3, rest: 90,
      previous: [{ weight: 60, amount: 8 }], previousOffset: 0,
      sets: [{ id: 'set2', weight: 60, amount: 8, done: false }],
    }],
  },
})

test('migrates v1 to v3 with defaults and keeps every existing datum', () => {
  const migrated = migrateState(v1State())
  assert.equal(migrated.version, 3)
  assert.equal(migrated.revision, 3)
  assert.deepEqual(migrated.habits[0].dates, ['2026-12-01'])
  assert.equal(migrated.habits[0].weeklyTarget, 0)
  assert.equal(migrated.habits[0].dailyTarget, 0)
  assert.equal(migrated.habits[0].unit, '')
  assert.equal(migrated.habits[0].step, 1)
  assert.deepEqual(migrated.habits[0].log, [])

  const exercise = migrated.routines[0].days[0].exercises[0]
  assert.equal(exercise.muscleGroup, 'cuerpo completo')
  assert.equal(exercise.progressionId, null)
  assert.equal(exercise.level, 0)

  const set = migrated.sessions[0].exercises[0].sets[0]
  assert.equal(set.weight, 60)
  assert.equal(set.amount, 8)
  assert.equal(set.type, 'normal')
  assert.equal(set.rpe, null)
  assert.equal(set.tut, null)
  assert.equal(migrated.sessions[0].exercises[0].muscleGroup, 'cuerpo completo')

  assert.equal(migrated.active.exercises[0].suggestion, null)
  assert.deepEqual(migrated.active.exercises[0].previous, [{ weight: 60, amount: 8 }])
  assert.equal(migrated.active.exercises[0].sets[0].type, 'normal')

  assert.deepEqual(migrated.settings, { lastBackupAt: null, bodyweight: [] })
  assert.equal(migrated.skills.length, 8)
  assert.ok(migrated.skills.every(skill => skill.level === 0 && skill.best.length === 0))
  assert.deepEqual(migrated.maxReps, [])
})

test('validateState accepts v1 backups and imports them as v3', () => {
  const validated = validateState(v1State())
  assert.equal(validated.version, 3)
  assert.equal(validated.habits[0].id, 'h1')
  assert.equal(validated.sessions[0].id, 's1')
  assert.equal(validated.active.id, 'a1')
  const backup = JSON.stringify({ app: 'DailyPulse & Lift', exportedAt: new Date().toISOString(), state: v1State() })
  const decoded = decodeBackup(backup)
  assert.deepEqual(decoded, validated)
})

test('validateState keeps new v2 fields and rejects unsupported versions', () => {
  const state = createInitialState()
  state.settings = { lastBackupAt: 123456, bodyweight: [{ date: '2026-12-01', kg: 72.5 }] }
  state.habits[0].weeklyTarget = 3
  state.habits[0].dailyTarget = 2
  state.habits[0].unit = 'litros'
  state.habits[0].step = 0.5
  state.habits[0].log = [{ date: '2026-12-01', amount: 1 }]
  state.routines[0].days[0].exercises[0].muscleGroup = 'pecho'
  state.routines[0].days[0].exercises[0].progressionId = 'push'
  state.routines[0].days[0].exercises[0].level = 2
  state.skills[0].level = 1
  state.skills[0].best = [{ level: 0, seconds: 15 }]
  state.skills[0].history = [{ date: '2026-12-01', level: 0, seconds: 15 }]
  state.maxReps = [{ id: 'm1', date: '2026-12-01', name: 'Dominadas', reps: 12 }]
  const validated = validateState(JSON.parse(JSON.stringify(state)))
  assert.deepEqual(validated, state)
  assert.equal(validated.version, 3)
  assert.deepEqual(validated.settings, state.settings)
  assert.deepEqual(validated.maxReps, state.maxReps)
  assert.throws(() => validateState({ ...state, version: 4 }), /versión/)
  assert.throws(() => validateState({ ...state, version: 99 }), /versión/)
})
