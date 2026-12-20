import test from 'node:test'
import assert from 'node:assert/strict'
import { createWorkout, exerciseStatus, newSet, nextUp, restState, workoutPosition } from '../src/domain/workout.js'

function routine() {
  const planned = { exerciseId: 'press', name: 'Press', mode: 'weight', target: 8, setCount: 2 }
  return createWorkout({ name: 'Fuerza' }, { name: 'Empuje', exercises: [
    { ...planned, id: 'a' }, { ...planned, id: 'b', name: 'Press de cierre', setCount: 1 },
  ] }, new Map(), 1000)
}

test('posición inicial y calentamiento a mitad del ejercicio', () => {
  const active = routine()
  const first = active.exercises[0]
  assert.deepEqual(workoutPosition(active), {
    exerciseIndex: 0, setIndex: 0, completedSets: 0, totalSets: 3, finished: false,
  })
  assert.equal(exerciseStatus(first), 'pendiente')
  Object.assign(first.sets[0], { type: 'warmup', done: true })
  assert.equal(exerciseStatus(first), 'en curso')
  assert.deepEqual(workoutPosition(active), {
    exerciseIndex: 0, setIndex: 1, completedSets: 1, totalSets: 3, finished: false,
  })
})

test('cambio de ejercicio con ID de catálogo repetido, final y serie añadida', () => {
  const active = routine()
  const [first, last] = active.exercises
  first.sets.forEach(set => { set.done = true })
  assert.equal(exerciseStatus(first), 'completado')
  assert.deepEqual(workoutPosition(active), {
    exerciseIndex: 1, setIndex: 0, completedSets: 2, totalSets: 3, finished: false,
  })
  last.sets[0].done = true
  assert.deepEqual(workoutPosition(active), {
    exerciseIndex: -1, setIndex: -1, completedSets: 3, totalSets: 3, finished: true,
  })
  first.sets.push(newSet(first, first.sets.at(-1)))
  assert.deepEqual(workoutPosition(active), {
    exerciseIndex: 0, setIndex: 2, completedSets: 3, totalSets: 4, finished: false,
  })
  first.sets[0].done = false
  assert.equal(workoutPosition(active).setIndex, 0)
})

test('descanso pendiente, vencido o cancelado', () => {
  assert.deepEqual(restState({ restEndsAt: 2001 }, 1000), { resting: true, remaining: 2 })
  for (const restEndsAt of [null, 1000, 999]) {
    assert.deepEqual(restState({ restEndsAt }, 1000), { resting: false, remaining: 0 })
  }
})

test('siguiente serie prellenada, siguiente ejercicio o fin', () => {
  const active = routine()
  const [first, last] = active.exercises
  first.sets[1].weight = 60
  const initial = workoutPosition(active)
  const expected = { type: 'set', setIndex: 1, weight: 60, amount: 8 }
  assert.deepEqual(nextUp(active), expected)
  first.sets[0].done = true
  assert.deepEqual(nextUp(active, initial), expected)
  assert.deepEqual(nextUp(active), { type: 'exercise', name: last.name })
  first.sets[1].done = true
  assert.equal(nextUp(active), null)
  last.sets[0].done = true
  assert.equal(nextUp(active), null)
})

test('la vista de lista puede dejar huecos entre series marcadas', () => {
  const active = routine()
  const [first, last] = active.exercises
  first.sets[1].done = true
  first.sets.push(newSet(first, { weight: 45, amount: 6 }))
  assert.equal(workoutPosition(active).setIndex, 0)
  assert.deepEqual(nextUp(active), { type: 'set', setIndex: 2, weight: 45, amount: 6 })
  last.sets[0].done = true
  first.sets[0].done = true
  assert.equal(nextUp(active), null)
})
