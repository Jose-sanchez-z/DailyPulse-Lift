import 'fake-indexeddb/auto'
import assert from 'node:assert/strict'
import test from 'node:test'
import localforage from 'localforage'
import { loadState } from '../src/data/repository.js'

const v1State = {
  version: 1,
  revision: 4,
  habits: [{ id: 'h1', name: 'Leer', icon: 'reading', goal: '10 páginas', dates: ['2026-12-01'] }],
  routines: [{
    id: 'r1', name: 'Rutina', days: [{
      weekday: 0, name: 'Empuje',
      exercises: [{ id: 'e1', exerciseId: 'ex1', name: 'Press', mode: 'weight', target: 8, setCount: 3, rest: 90 }],
    }],
  }],
  sessions: [],
  active: null,
}

test('migrates stored v1 state to v2 when loading from IndexedDB and persists it', async () => {
  const database = localforage.createInstance({
    name: 'dailypulse', storeName: 'app', driver: localforage.INDEXEDDB,
  })
  await database.setItem('state', v1State)
  const loaded = await loadState()
  assert.equal(loaded.version, 2)
  assert.equal(loaded.revision, 4)
  assert.deepEqual(loaded.habits[0].dates, ['2026-12-01'])
  assert.equal(loaded.habits[0].dailyTarget, 0)
  assert.equal(loaded.routines[0].days[0].exercises[0].muscleGroup, 'cuerpo completo')
  assert.deepEqual(loaded.settings, { lastBackupAt: null, bodyweight: [] })
  assert.equal(loaded.skills.length, 8)
  assert.deepEqual(loaded.maxReps, [])

  const stored = await database.getItem('state')
  assert.equal(stored.version, 2)
  assert.deepEqual(stored, loaded)
})
