import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeBackup, encodeBackup } from '../src/data/backup.js'
import { loadState, updateState } from '../src/data/repository.js'
import { completeWorkout, createWorkout, projectHistory } from '../src/domain/workout.js'

test('seeds once, saves concurrent changes in order and recovers an active workout', async () => {
  const initial = await loadState()
  assert.equal(initial.habits.length, 3)
  const routine = initial.routines[0]
  const draft = createWorkout(routine, routine.days[0], new Map())
  await Promise.all([
    updateState(state => { state.habits[0].dates.push('2026-12-03') }),
    updateState(state => { state.active = draft }),
  ])
  const recovered = await loadState()
  assert.equal(recovered.revision, 2)
  assert.equal(recovered.habits[0].id, initial.habits[0].id)
  assert.deepEqual(recovered.habits[0].dates, ['2026-12-03'])
  assert.deepEqual(recovered.active, draft)

  await updateState(state => {
    const set = state.active.exercises[0].sets[0]
    set.done = true
    set.weight = 25
    state.sessions.push(completeWorkout(state.active))
    state.active = null
  })
  const saved = await loadState()
  const backup = encodeBackup(saved)
  const restored = decodeBackup(backup)
  assert.deepEqual(restored, saved)
  assert.equal(projectHistory(restored.sessions).records.size, 1)
  await assert.rejects(updateState(state => { state.habits[0].dates.push('2026-02-31') }), /inválidos/)
  assert.deepEqual(await loadState(), saved)
  assert.throws(() => decodeBackup(backup.replace('"version": 1', '"version": 99')), /versión/)
})
