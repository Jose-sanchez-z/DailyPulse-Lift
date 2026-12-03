import assert from 'node:assert/strict'
import test from 'node:test'
import { dateKey, offsetDate, streak, weekday } from '../src/domain/calendar.js'

test('uses local calendar days across month and offset changes', () => {
  const sunday = new Date(2026, 2, 8, 1, 30)
  const monday = offsetDate(sunday, 1)
  assert.equal(dateKey(monday), '2026-03-09')
  assert.equal(weekday(sunday), 6)
  assert.equal(weekday(monday), 0)
  assert.equal(dateKey(offsetDate(new Date(2026, 0, 1), -1)), '2025-12-31')
})

test('keeps a streak from yesterday while today is pending and stops at gaps', () => {
  const today = new Date(2026, 11, 3)
  assert.equal(streak(['2026-12-01', '2026-12-02'], today), 2)
  assert.equal(streak(['2026-12-01', '2026-12-03'], today), 1)
  assert.equal(streak(['2026-11-28'], today), 0)
})
