import assert from 'node:assert/strict'
import test from 'node:test'
import { completeWorkout, createWorkout, evaluate, exerciseStats, projectHistory } from '../src/domain/workout.js'

const set = (weight, amount, done = true) => ({ weight, amount, done })
const exercise = (sets, mode = 'weight') => ({ id: 'row', exerciseId: 'lift', name: 'Remo', mode, sets })
const session = exercises => ({ id: 'previous', exercises })

test('computes the three modalities with separate units and estimated Epley', () => {
  assert.deepEqual(exerciseStats('weight', [set(60, 10), set(60, 9)]), {
    total: 1140, best: 80, metrics: { volume: 1140, epley: 80 },
  })
  assert.deepEqual(exerciseStats('reps', [set(0, 5), set(0, 8)]), {
    total: 13, best: 8, metrics: { reps: 13, bestReps: 8 },
  })
  assert.deepEqual(exerciseStats('time', [set(0, 35), set(0, 30)]), {
    total: 65, best: 35, metrics: { time: 65, bestTime: 35 },
  })
})

test('compares volume independently from 1RM, excluding unchecked sets', () => {
  const { latest, records } = projectHistory([session([exercise([set(60, 10), set(60, 10)])])])
  const [result] = evaluate([exercise([set(85, 5), set(90, 9, false)])], latest, records)
  assert.equal(result.status, 'below')
  assert.equal(result.delta, -775)
  assert.deepEqual(result.marks, [{ metric: 'epley', value: 99.17, improved: true }])
  assert.equal(evaluate([exercise([set(60, 20)])], latest, records)[0].status, 'equal')
  assert.equal(evaluate([exercise([set(60, 21)])], latest, records)[0].status, 'above')
  assert.equal(evaluate([exercise([set(0, 12)], 'reps')], latest, records)[0].status, 'first')
})

test('prefills the latest sets across duplicate rows and finalizes only checked series', () => {
  const { latest } = projectHistory([session([exercise([set(60, 10), set(57.5, 9)])])])
  const planned = { ...exercise([]), target: 12, setCount: 1, rest: 90 }
  const active = createWorkout({ name: 'Rutina' }, {
    name: 'Torso', exercises: [planned, { ...planned, id: 'duplicate', setCount: 2 }],
  }, latest, 1000)
  assert.deepEqual(active.exercises.flatMap(item => item.sets.map(({ weight, amount }) => [weight, amount])),
    [[60, 10], [57.5, 9], [0, 12]])
  assert.throws(() => completeWorkout(active, 2000), /al menos una serie/)
  active.exercises[1].sets[0].done = true
  const finished = completeWorkout(active, 2000)
  assert.equal(finished.exercises.length, 1)
  assert.equal(finished.exercises[0].sets.length, 1)
  assert.equal(finished.exercises[0].previous, undefined)
})
