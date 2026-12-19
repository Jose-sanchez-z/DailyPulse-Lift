import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addSkillHolds, progressionAdvice, skillProgress, skillSuggestion,
} from '../src/domain/calisthenics.js'
import {
  addHabitAmount, habitProgress, habitStats, toggleHabit,
} from '../src/domain/habits.js'
import { stagnationReport } from '../src/domain/progress.js'
import { ladder, plateCalculator, pyramid, tabataPhases, tempoPhases } from '../src/domain/tools.js'
import {
  createWorkout, evaluate, exerciseStats, projectHistory, relativeStrength,
} from '../src/domain/workout.js'

let counter = 0
const set = (weight, amount, extra = {}) => ({
  id: 'set-' + (++counter), weight, amount, done: true, type: 'normal', rpe: null, tut: null, ...extra,
})
const exercise = (sets, extra = {}) => ({
  id: 'row-' + (++counter), exerciseId: 'ex1', name: 'Press', mode: 'weight', target: 8, setCount: 3, rest: 90,
  muscleGroup: 'pecho', progressionId: null, level: 0, sets, ...extra,
})
const session = (id, exercises, startedAt = Date.parse('2026-12-01T12:00:00')) => ({
  id, routineName: 'Rutina', dayName: 'Día', startedAt, endedAt: startedAt + 1000, notes: '', exercises,
})

function suggestionFor(sessions, planExtra = {}) {
  const planned = {
    ...exercise([], planExtra), id: 'plan-row', sets: [],
  }
  const plan = { name: 'Rutina', days: [{ name: 'Día', exercises: [planned] }] }
  const { latest } = projectHistory(sessions)
  const active = createWorkout(plan, plan.days[0], latest, 5000)
  return active.exercises[0].suggestion
}

test('suggests progressive overload after completing all sets at target', () => {
  const weightSession = session('s1', [exercise([set(60, 8), set(60, 8), set(60, 8)])])
  assert.deepEqual(suggestionFor([weightSession]), { weight: 62.5, amount: 8, kind: 'increase' })

  const repsSession = session('s2', [exercise([set(0, 12), set(0, 12), set(0, 12)], {
    exerciseId: 'push', mode: 'reps', target: 12,
  })])
  assert.deepEqual(suggestionFor([repsSession], { exerciseId: 'push', mode: 'reps', target: 12 }),
    { weight: 0, amount: 13, kind: 'increase' })

  const timeSession = session('s3', [exercise([set(0, 45), set(0, 45), set(0, 45)], {
    exerciseId: 'core', mode: 'time', target: 45,
  })])
  assert.deepEqual(suggestionFor([timeSession], { exerciseId: 'core', mode: 'time', target: 45 }),
    { weight: 0, amount: 50, kind: 'increase' })
})

test('suggests maintaining after one failure and lowering after two consecutive failures', () => {
  const oneFailure = session('s1', [exercise([set(60, 6), set(60, 6), set(60, 6)])])
  assert.deepEqual(suggestionFor([oneFailure]), { weight: 60, amount: 6, kind: 'maintain' })

  const secondFailure = session('s2', [exercise([set(60, 6), set(60, 6), set(60, 6)])], Date.parse('2026-12-03T12:00:00'))
  assert.deepEqual(suggestionFor([oneFailure, secondFailure]), { weight: 57.5, amount: 8, kind: 'decrease' })
})

test('warm-up sets are excluded from volume, records and comparisons', () => {
  const stats = exerciseStats('weight', [set(100, 10, { type: 'warmup' }), set(60, 8)])
  assert.deepEqual(stats, { total: 480, best: 76, metrics: { volume: 480, epley: 76 } })

  const first = session('s1', [exercise([set(60, 8)])])
  const { latest, records, summaries } = projectHistory([first])
  assert.equal(records.get('ex1:weight').metrics.volume.value, 480)
  assert.equal(summaries.get('s1').totals.weight, 480)

  const second = session('s2', [exercise([set(100, 10, { type: 'warmup' }), set(60, 8)])])
  const [result] = evaluate([exercise([set(100, 10, { type: 'warmup' }), set(60, 8)])], latest, records)
  assert.deepEqual(result.marks, [])
  assert.equal(result.status, 'equal')
  assert.deepEqual(evaluate([exercise([set(100, 10, { type: 'warmup' })])], latest, records), [])
  assert.equal(projectHistory([first, second]).records.get('ex1:weight').metrics.volume.value, 480)
})

test('relative strength divides estimated 1RM by bodyweight and bodyweight modes adjust load', () => {
  assert.equal(relativeStrength(80, 64), 1.25)
  assert.equal(relativeStrength(80, 0), null)
  assert.equal(relativeStrength(80, null), null)

  assert.deepEqual(exerciseStats('lastre', [set(10, 5)], 70), {
    total: 400, best: 93.33, metrics: { volume: 400, epley: 93.33 },
  })
  assert.deepEqual(exerciseStats('assisted', [set(20, 5)], 70), {
    total: 250, best: 58.33, metrics: { volume: 250, epley: 58.33 },
  })
  assert.equal(exerciseStats('lastre', [set(10, 5, { type: 'warmup' })], 70).total, 0)

  const startedAt = new Date(2026, 11, 1, 12).getTime()
  const history = projectHistory(
    [session('s1', [exercise([set(10, 5)], { mode: 'lastre' })], startedAt)],
    [{ date: '2026-12-01', kg: 70 }])
  assert.equal(history.records.get('ex1:lastre').metrics.volume.value, 400)
})

test('detects stagnation after three sessions without volume or best-set progress', () => {
  const same = [
    session('s1', [exercise([set(60, 5)])], Date.parse('2026-12-01T12:00:00')),
    session('s2', [exercise([set(60, 5)])], Date.parse('2026-12-03T12:00:00')),
    session('s3', [exercise([set(60, 5)])], Date.parse('2026-12-05T12:00:00')),
  ]
  const report = stagnationReport(same)
  const item = report.get('ex1:weight')
  assert.ok(item)
  assert.equal(item.deloadWeight, 54)
  assert.match(item.label, /54 kg/)
  assert.equal(stagnationReport(same.slice(0, 2)).size, 0)

  const improving = [
    session('s1', [exercise([set(60, 5)])], Date.parse('2026-12-01T12:00:00')),
    session('s2', [exercise([set(60, 6)])], Date.parse('2026-12-03T12:00:00')),
    session('s3', [exercise([set(60, 7)])], Date.parse('2026-12-05T12:00:00')),
  ]
  assert.equal(stagnationReport(improving).size, 0)
})

test('suggests calisthenics level up after two consecutive sessions and down below half target', () => {
  const pushExercise = (sets, level = 0) => exercise(sets, {
    exerciseId: 'cal-push', name: 'Flexiones de rodillas', mode: 'reps', target: 12,
    progressionId: 'push', level, muscleGroup: 'pecho',
  })
  const first = session('s1', [pushExercise([set(0, 12), set(0, 12), set(0, 12)])], Date.parse('2026-12-01T12:00:00'))
  const second = session('s2', [pushExercise([set(0, 12), set(0, 12), set(0, 12)])], Date.parse('2026-12-03T12:00:00'))
  assert.equal(progressionAdvice([first]).size, 0)
  const up = progressionAdvice([first, second]).get('cal-push:reps')
  assert.equal(up.type, 'up')
  assert.equal(up.targetLevel, 1)
  assert.equal(up.targetName, 'Flexiones')

  const notAll = session('s3', [pushExercise([set(0, 12), set(0, 11), set(0, 12)])], Date.parse('2026-12-05T12:00:00'))
  assert.equal(progressionAdvice([first, notAll]).size, 0)

  const low = session('s4', [pushExercise([set(0, 4), set(0, 4), set(0, 4)], 2)], Date.parse('2026-12-07T12:00:00'))
  const down = progressionAdvice([low]).get('cal-push:reps')
  assert.equal(down.type, 'down')
  assert.equal(down.targetLevel, 1)
})

test('registers skill holds and detects the 3 x goal level-up', () => {
  const skill = { id: 'handstand', level: 0, best: [], history: [] }
  const three = addSkillHolds(skill, [15, 15, 15], '2026-12-01')
  assert.equal(three.levelUp, true)
  assert.deepEqual(three.skill.best, [{ level: 0, seconds: 15 }])
  assert.equal(three.skill.history.length, 3)
  assert.equal(addSkillHolds(skill, [15, 15], '2026-12-01').levelUp, false)
  assert.equal(addSkillHolds(skill, [10, 10, 10], '2026-12-01').levelUp, false)
  const progress = skillProgress(three.skill)
  assert.equal(progress.percent, 100)
  assert.match(skillSuggestion(three.skill), /Sube/)
})

test('quantity and weekly-frequency habits track progress and streaks', () => {
  const habit = {
    id: 'h1', name: 'Agua', icon: 'water', goal: '', dates: [],
    weeklyTarget: 0, dailyTarget: 2, unit: 'litros', step: 0.5, log: [],
  }
  assert.equal(addHabitAmount(habit, '2026-12-01', 1), 1)
  assert.deepEqual(habit.dates, [])
  assert.equal(habitProgress(habit, '2026-12-01').percent, 50)
  assert.equal(addHabitAmount(habit, '2026-12-01', 1), 2)
  assert.deepEqual(habit.dates, ['2026-12-01'])
  assert.equal(habitProgress(habit, '2026-12-01').done, true)
  toggleHabit(habit, '2026-12-01')
  assert.deepEqual(habit.dates, [])
  assert.deepEqual(habit.log, [])

  const weekly = {
    id: 'h2', name: 'Correr', icon: 'movement', goal: '', weeklyTarget: 3, dailyTarget: 0, unit: '', step: 1,
    log: [],
    dates: ['2026-12-01', '2026-12-02', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-14', '2026-12-15', '2026-12-16'],
  }
  const today = new Date(2026, 11, 16, 12)
  const stats = habitStats(weekly, today)
  assert.equal(stats.current, 2)
  assert.equal(stats.best, 2)
  assert.equal(stats.unit, 'semanas')
  assert.equal(stats.weekly, 100)

  const daily = {
    id: 'h3', name: 'Leer', icon: 'reading', goal: '', weeklyTarget: 0, dailyTarget: 0, unit: '', step: 1, log: [],
    dates: ['2026-11-01', '2026-11-02', '2026-11-03'],
  }
  const dailyStats = habitStats(daily, today)
  assert.equal(dailyStats.current, 0)
  assert.equal(dailyStats.best, 3)
  assert.equal(dailyStats.unit, 'días')
})

test('plate calculator, pyramids, ladders and timer plans', () => {
  const exact = plateCalculator(60, 20)
  assert.equal(exact.achievable, true)
  assert.deepEqual(exact.perSide, [{ plate: 20, count: 1 }])
  const notExact = plateCalculator(61, 20)
  assert.equal(notExact.achievable, false)
  assert.equal(notExact.total, 60)
  assert.equal(notExact.remainder, 1)
  assert.deepEqual(pyramid(4), [1, 2, 3, 4, 3, 2, 1])
  assert.deepEqual(ladder(3), [1, 2, 3])
  assert.deepEqual(tempoPhases(3, 1, 1).map(phase => phase.name), ['Bajada', 'Pausa', 'Subida'])
  assert.equal(tabataPhases(2, 20, 10).length, 3)
})
