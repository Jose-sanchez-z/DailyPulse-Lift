import localforage from 'localforage'
import { validateState } from './backup.js'
import { createInitialState } from './seed.js'

const key = 'state'
const database = localforage.createInstance({
  name: 'dailypulse', storeName: 'app', driver: localforage.INDEXEDDB,
})
let pending = Promise.resolve()

function serialized(operation) {
  const next = pending.then(() => {
    const locks = globalThis.navigator?.locks
    return locks ? locks.request('dailypulse-state', operation) : operation()
  })
  pending = next.catch(() => {})
  return next
}

async function current() {
  const stored = await database.getItem(key)
  return stored === null ? null : validateState(stored)
}

export function loadState() {
  return serialized(async () => {
    const saved = await current()
    return saved ?? database.setItem(key, createInitialState())
  })
}

export function updateState(change) {
  return serialized(async () => {
    const previous = await current()
    if (!previous) throw new Error('No se encontró el almacenamiento inicial.')
    const next = change(previous)
    if (next === false) return previous
    previous.revision++
    return database.setItem(key, validateState(previous))
  })
}
