import test from 'node:test'
import assert from 'node:assert/strict'
import { createInitialState, makeHabit } from '../src/data/seed.js'
import { createWorkout, completeWorkout } from '../src/domain/workout.js'
import { validateState, decodeBackup, encodeBackup } from '../src/data/backup.js'
import { migrateState } from '../src/data/migrations.js'
import { challenges, templates } from '../src/data/habitCatalog.js'
import { addHabitAmount, habitStats, habitProgress, toggleHabit } from '../src/domain/habits.js'
import { parseKey, scheduled, shift, daySummary, editHabit, due, togglePause, isPaused } from '../src/domain/habitSchedule.js'
import { achievements, challengeProgress } from '../src/domain/habitStatistics.js'
import { elapsed, timeFactor } from '../src/domain/habitFocus.js'
import { reminders } from '../src/platform/habitNotifications.js'

const start = '2026-03-02'
const day = n => shift(start, n)
const habit = fields => makeHabit('Leer', 'reading', '', { start, ...fields })

test('v2 migration preserves partial logs, workouts, skills and an active rest timer', () => {
  const old = createInitialState()
  const r = old.routines[0]
  const previous = createWorkout(r, r.days[0], new Map(), 1000)
  previous.exercises[0].sets[0].done = true
  old.sessions.push(completeWorkout(previous, 2000))
  old.active = createWorkout(r, r.days[1], new Map(), 3000)
  old.active.restEndsAt = 4500
  old.skills[0].history.push({ date: start, level: 0, seconds: 15 })
  delete old.medals
  old.version = 2
  old.habits = [{ id: 'abc', name: 'Leer', icon: 'reading', goal: '', dates: [day(1)],
    dailyTarget: 2, weeklyTarget: 4, step: 1, unit: 'páginas', log: [{ date: start, amount: 1 }] }]
  const original = structuredClone(old)
  const next = validateState(old)
  assert.deepEqual(old, original)
  assert.equal(next.version, 3)
  assert.deepEqual(migrateState(next), next)
  for (const key of ['sessions', 'routines', 'active', 'skills', 'maxReps', 'settings']) assert.deepEqual(next[key], old[key])
  for (const [key, value] of Object.entries(old.habits[0])) assert.deepEqual(next.habits[0][key], value)
  assert.equal(next.habits[0].start, start)
})

test('backup validates and restores notes, reminders, achievements and paused challenges', () => {
  const state = createInitialState()
  state.medals = ['first']
  state.habits = [habit({ challenge: { id: 'read', pauses: [{ from: day(3), until: '' }] },
    notes: [{ date: start, text: 'Buen día' }], focus: [{ date: start, seconds: 30 }], reminder: '10:30' })]
  assert.deepEqual(decodeBackup(encodeBackup(state)), state)
  state.habits[0].reminder = '30:00'
  assert.throws(() => validateState(state), /inválidos/)
})

test('custom weekdays skip rest days and do not break an unfinished current day', () => {
  const h = habit({ weekdays: [0, 2, 4], dates: [start, day(2), day(4)] })
  const stats = n => habitStats(h, parseKey(day(n)))
  assert.equal(stats(6).current, 3)
  assert.equal(stats(7).current, 3)
  assert.equal(stats(8).current, 0)
  assert.equal(stats(8).best, 3)
  assert.equal(stats(8).total, 75)
  assert.equal(achievements([h], day(6)).perfect, 3)
  assert.equal(daySummary([h], day(1)).percent, null)
  assert.equal(daySummary([h], day(2)).percent, 100)
})

test('weekly targets count distinct days, exclude future records and preserve current week', () => {
  const h = habit({ weeklyTarget: 2, dates: [day(0), day(2), day(10), day(12)] })
  assert.equal(habitStats(h, parseKey(day(9))).current, 1)
  assert.equal(habitStats(h, parseKey(day(9))).weekly, 0)
  assert.equal(habitStats(h, parseKey(day(13))).best, 2)
  assert.equal(due(h, day(6)), false)
  assert.equal(due(h, day(20)), true)
})

test('task appears once, schedule edits preserve prior dates and quantities', () => {
  const h = habit({ once: start, dailyTarget: 1, step: 0.25 })
  assert.equal(scheduled(h, day(1)), false)
  editHabit(h, { once: '', weekdays: [1], dailyTarget: 3 }, day(1))
  assert.equal(scheduled(h, start), true)
  assert.equal(scheduled(h, day(1)), true)
  assert.equal(scheduled(h, day(2)), false)
  addHabitAmount(h, start)
  addHabitAmount(h, day(1), 3)
  assert.equal(habitProgress(h, start).percent, 25)
  assert.deepEqual(h.dates, [day(1)])
  addHabitAmount(h, day(1), -0.25)
  assert.deepEqual(h.dates, [])
  toggleHabit(h, start)
  assert.equal(habitProgress(h, start).value, 1)
})

test('ten guided challenges have three stages, pause gaps never count', () => {
  assert.equal(challenges.length, 10)
  assert.equal(new Set(templates.map(t => t.category)).size, 5)
  assert.ok(challenges.every(c => c.tips.length === 3))
  const h = habit({ challenge: { id: 'read', pauses: [{ from: day(1), until: day(3) }] } })
  for (let i = 0; i < 32; i++) h.dates.push(day(i))
  assert.equal(challengeProgress(h, day(2)).count, 1)
  assert.equal(challengeProgress(h, day(10)).stage, 0)
  assert.equal(challengeProgress(h, day(11)).stage, 1)
  assert.equal(challengeProgress(h, day(21)).stage, 2)
  assert.equal(challengeProgress(h, day(30)).finished, false)
  assert.equal(challengeProgress(h, day(31)).finished, true)
})

test('medals unlock at real thresholds and never count future dates', () => {
  const h = habit({ challenge: { id: 'read', pauses: [] }, dates: Array.from({ length: 100 }, (_,i) => day(i)) })
  assert.deepEqual(achievements([h], start).earned, ['first'])
  assert.deepEqual(achievements([h], day(2)).earned, ['first', 'three'])
  assert.deepEqual(achievements([h], day(6)).earned, ['first', 'three', 'seven', 'perfect'])
  assert.equal(achievements([h], day(28)).earned.includes('challenge'), false)
  assert.equal(achievements([h], day(99)).earned.length, 8)
})

test('timer ignores pause duration, caps countdown, and converts time units', () => {
  assert.equal(elapsed(null, 12, 20000, 0), 12)
  assert.equal(elapsed(20000, 12, 30000, 0), 22)
  assert.equal(elapsed(20000, 12, 30000, 15), 15)
  assert.equal(timeFactor('minutos'), 60)
  assert.equal(timeFactor('páginas'), 0)
})

test('native rules exclude disabled and paused reminders and private notes', () => {
  const h = habit({ reminder: '12:30', notes: [{ date: start, text: 'Privado' }] })
  assert.deepEqual(reminders([habit({})], start), [])
  assert.equal(reminders([h], start)[0].notes, undefined)
  h.challenge = { id: 'study', pauses: [{ from: start, until: '' }] }
  assert.deepEqual(reminders([h], start), [])
})

test('pausing after completion preserves today and excludes every later paused date', () => {
  const h = habit({ dates: [start, day(1)], challenge: { id: 'read', pauses: [] }, reminder: '12:30' })
  togglePause(h, start)
  assert.equal(isPaused(h), true)
  assert.equal(challengeProgress(h, day(2)).count, 1)
  assert.deepEqual(reminders([h], start), [])
  togglePause(h, day(3))
  assert.equal(scheduled(h, day(3)), true)
  assert.equal(scheduled(h, day(1)), false)
  assert.equal(isPaused(h), false)
})
