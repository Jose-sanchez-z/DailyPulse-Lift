import { dateKey } from './calendar.js'
import { exerciseKey, id, workingSets } from './workout.js'

const level = (name, extra = {}) => ({ name, ...extra })

export const chains = {
  push: {
    id: 'push', name: 'Empuje', target: 12,
    levels: [
      level('Flexiones de rodillas', { mode: 'reps', muscleGroup: 'pecho' }),
      level('Flexiones', { mode: 'reps', muscleGroup: 'pecho' }),
      level('Flexiones diamante', { mode: 'reps', muscleGroup: 'tríceps' }),
      level('Flexiones declinadas', { mode: 'reps', muscleGroup: 'pecho' }),
      level('Flexiones arqueras', { mode: 'reps', muscleGroup: 'pecho' }),
      level('Pseudo planche', { mode: 'reps', muscleGroup: 'hombro' }),
      level('Flexión a una mano', { mode: 'reps', muscleGroup: 'pecho' }),
    ],
  },
  pull: {
    id: 'pull', name: 'Tracción', target: 8,
    levels: [
      level('Remo invertido', { mode: 'reps', muscleGroup: 'espalda' }),
      level('Dominadas negativas', { mode: 'reps', muscleGroup: 'espalda' }),
      level('Dominadas', { mode: 'reps', muscleGroup: 'espalda' }),
      level('Dominadas arqueras', { mode: 'reps', muscleGroup: 'espalda' }),
      level('Dominada a una mano asistida', { mode: 'assisted', muscleGroup: 'espalda' }),
    ],
  },
  dips: {
    id: 'dips', name: 'Fondos', target: 10,
    levels: [
      level('Fondos en banco', { mode: 'reps', muscleGroup: 'tríceps' }),
      level('Fondos en paralelas', { mode: 'reps', muscleGroup: 'tríceps' }),
      level('Fondos con lastre', { mode: 'lastre', muscleGroup: 'tríceps' }),
    ],
  },
  legs: {
    id: 'legs', name: 'Pierna', target: 12,
    levels: [
      level('Sentadilla', { mode: 'reps', muscleGroup: 'pierna' }),
      level('Sentadilla búlgara', { mode: 'reps', muscleGroup: 'pierna' }),
      level('Pistol asistida', { mode: 'assisted', muscleGroup: 'pierna' }),
      level('Pistol', { mode: 'reps', muscleGroup: 'pierna' }),
      level('Skater squat', { mode: 'reps', muscleGroup: 'pierna' }),
    ],
  },
  core: {
    id: 'core', name: 'Core', target: 30,
    levels: [
      level('Plancha', { mode: 'time', muscleGroup: 'core', target: 30 }),
      level('Hollow body', { mode: 'time', muscleGroup: 'core', target: 20 }),
      level('L-sit', { mode: 'time', muscleGroup: 'core', target: 15 }),
      level('Dragon flag', { mode: 'time', muscleGroup: 'core', target: 10 }),
    ],
  },
}

export const chainList = Object.values(chains)

export function chainExercise(progressionId, levelIndex = 0, extra = {}) {
  const chain = chains[progressionId]
  if (!chain) throw new Error('Progresión desconocida.')
  const variant = chain.levels[levelIndex]
  if (!variant) throw new Error('Nivel de progresión desconocido.')
  const mode = variant.mode ?? 'reps'
  const target = variant.target ?? chain.target
  return {
    id: id(),
    exerciseId: `cal-${chain.id}-${levelIndex}-${mode}`,
    name: variant.name,
    mode,
    target,
    setCount: 3,
    rest: mode === 'time' ? 60 : 90,
    muscleGroup: variant.muscleGroup ?? 'cuerpo completo',
    progressionId: chain.id,
    level: levelIndex,
    ...extra,
  }
}

export const calisthenicsExercises = chainList.flatMap(chain =>
  chain.levels.map((variant, index) => chainExercise(chain.id, index)))

export function progressionExercise(progressionId, levelIndex) {
  return calisthenicsExercises.find(item => item.progressionId === progressionId && item.level === levelIndex)
}

export function nextLevel(progressionId, levelIndex) {
  const chain = chains[progressionId]
  if (!chain) return null
  return chain.levels[levelIndex + 1] ? { level: levelIndex + 1, ...chain.levels[levelIndex + 1] } : null
}

export function previousLevel(progressionId, levelIndex) {
  const chain = chains[progressionId]
  if (!chain) return null
  return chain.levels[levelIndex - 1] ? { level: levelIndex - 1, ...chain.levels[levelIndex - 1] } : null
}

function achieved(entry) {
  const sets = workingSets(entry.sets)
  return sets.length >= 3 && sets.every(set => set.amount >= entry.target)
}

export function progressionAdvice(sessions) {
  const history = new Map()
  for (const session of sessions) {
    for (const exercise of session.exercises) {
      if (!exercise.progressionId) continue
      const sets = workingSets(exercise.sets).filter(set => set.done)
      if (!sets.length) continue
      const key = exerciseKey(exercise)
      const list = history.get(key) ?? []
      list.push({
        key,
        name: exercise.name,
        mode: exercise.mode,
        target: exercise.target,
        level: exercise.level ?? 0,
        progressionId: exercise.progressionId,
        sets,
      })
      history.set(key, list)
    }
  }
  const advice = new Map()
  for (const [key, entries] of history) {
    const last = entries.at(-1)
    const before = entries.at(-2)
    const chain = chains[last.progressionId]
    if (!chain) continue
    if (before && achieved(last) && achieved(before) && last.level + 1 < chain.levels.length) {
      const target = chain.levels[last.level + 1]
      advice.set(key, {
        type: 'up', key, name: last.name, mode: last.mode, level: last.level, targetLevel: last.level + 1,
        targetName: target.name,
        message: `Sube a «${target.name}»: completaste 3 × ${last.target} en 2 sesiones seguidas.`,
      })
      continue
    }
    const bestSet = Math.max(...last.sets.map(set => set.amount))
    if (last.level > 0 && bestSet < last.target * 0.5) {
      const target = chain.levels[last.level - 1]
      advice.set(key, {
        type: 'down', key, name: last.name, mode: last.mode, level: last.level, targetLevel: last.level - 1,
        targetName: target.name,
        message: `Baja a «${target.name}»: no llegaste al 50 % del objetivo (${last.target}).`,
      })
    }
  }
  return advice
}

export const skillDefinitions = [
  { id: 'handstand', name: 'Handstand', goalSeconds: 15, levels: ['Pared asistido', 'Pies en pared', 'Libre', 'Press a handstand'] },
  { id: 'muscle-up', name: 'Muscle-up', goalSeconds: 10, levels: ['Dominadas altas', 'Negativo controlado', 'Muscle-up estricto', 'Con lastre'] },
  { id: 'front-lever', name: 'Front lever', goalSeconds: 15, levels: ['Tuck', 'Avanzado tuck', 'Una pierna', 'Straddle', 'Completo'] },
  { id: 'back-lever', name: 'Back lever', goalSeconds: 15, levels: ['Tuck', 'Avanzado tuck', 'Straddle', 'Completo'] },
  { id: 'planche', name: 'Planche', goalSeconds: 10, levels: ['Frog stand', 'Tuck', 'Avanzado tuck', 'Straddle', 'Completo'] },
  { id: 'l-sit', name: 'L-sit', goalSeconds: 20, levels: ['Tuck', 'Una pierna', 'L-sit', 'V-sit'] },
  { id: 'human-flag', name: 'Human flag', goalSeconds: 10, levels: ['Tuck', 'Straddle', 'Completo'] },
  { id: 'pistol', name: 'Pistol', goalSeconds: 15, levels: ['Asistida', 'Caja', 'Pistol', 'Con lastre'] },
]

export const skillDefinition = skillId => skillDefinitions.find(skill => skill.id === skillId)

export function defaultSkills() {
  return skillDefinitions.map(skill => ({ id: skill.id, level: 0, best: [], history: [] }))
}

export function skillBest(skill, levelIndex = skill.level) {
  return Math.max(0, ...(skill.best ?? []).filter(entry => entry.level === levelIndex).map(entry => entry.seconds))
}

export function skillProgress(skill) {
  const definition = skillDefinition(skill.id)
  if (!definition) return { percent: 0, best: 0, goal: 15, next: null, levelName: '' }
  const best = skillBest(skill)
  const goal = definition.goalSeconds
  return {
    percent: Math.min(100, Math.round(100 * best / goal)),
    best,
    goal,
    next: definition.levels[skill.level + 1] ?? null,
    levelName: definition.levels[skill.level] ?? '',
  }
}

export function skillSuggestion(skill) {
  const progress = skillProgress(skill)
  if (!progress.next) return null
  const hits = (skill.history ?? []).filter(entry =>
    entry.level === skill.level && entry.seconds >= progress.goal).length
  if (hits < 3 || progress.best < progress.goal) return null
  return `Completaste 3 × ${progress.goal} s en «${progress.levelName}». Sube a «${progress.next}».`
}

export function addSkillHolds(skill, holds, date = dateKey()) {
  const definition = skillDefinition(skill.id)
  const best = new Map((skill.best ?? []).map(entry => [entry.level, entry.seconds]))
  const history = [...(skill.history ?? [])]
  for (const seconds of holds) {
    if (!Number.isFinite(seconds) || seconds <= 0) continue
    best.set(skill.level, Math.max(best.get(skill.level) ?? 0, seconds))
    history.push({ date, level: skill.level, seconds: Math.round(seconds) })
  }
  const updated = {
    ...skill,
    best: [...best.entries()].sort((a, b) => a[0] - b[0]).map(([level, seconds]) => ({ level, seconds })),
    history: history.slice(-200),
  }
  const levelUp = Boolean(definition) &&
    holds.filter(seconds => seconds >= definition.goalSeconds).length >= 3 &&
    skill.level + 1 < definition.levels.length
  return { skill: updated, levelUp }
}

export function levelUpSkill(skill) {
  const definition = skillDefinition(skill.id)
  if (!definition || skill.level + 1 >= definition.levels.length) return skill
  return { ...skill, level: skill.level + 1 }
}

export function setSkillLevel(skill, levelIndex) {
  const definition = skillDefinition(skill.id)
  if (!definition) return skill
  return { ...skill, level: Math.max(0, Math.min(definition.levels.length - 1, levelIndex)) }
}

const templateExercise = (progressionId, levelIndex, extra = {}) => chainExercise(progressionId, levelIndex, extra)

export const calisthenicsTemplates = [
  {
    id: 'template-principiante', name: 'Calistenia · Principiante', level: 'Principiante',
    description: 'Tres días de base para construir fuerza con progresiones sencillas.',
    days: [
      {
        weekday: 0, name: 'Empuje base',
        exercises: [
          templateExercise('push', 0, { setCount: 3, target: 10, rest: 75 }),
          templateExercise('dips', 0, { setCount: 3, target: 10, rest: 75 }),
          templateExercise('core', 0, { setCount: 3, target: 25, rest: 45 }),
        ],
      },
      {
        weekday: 2, name: 'Tracción base',
        exercises: [
          templateExercise('pull', 0, { setCount: 3, target: 10, rest: 75 }),
          templateExercise('pull', 1, { setCount: 3, target: 5, rest: 90 }),
          templateExercise('core', 1, { setCount: 3, target: 20, rest: 45 }),
        ],
      },
      {
        weekday: 4, name: 'Pierna base',
        exercises: [
          templateExercise('legs', 0, { setCount: 3, target: 15, rest: 60 }),
          templateExercise('legs', 1, { setCount: 3, target: 10, rest: 75 }),
          templateExercise('core', 2, { setCount: 3, target: 10, rest: 60 }),
        ],
      },
    ],
  },
  {
    id: 'template-intermedio', name: 'Calistenia · Intermedio', level: 'Intermedio',
    description: 'Más volumen y variantes exigentes para empuje, tracción y pierna.',
    days: [
      {
        weekday: 0, name: 'Empuje intermedio',
        exercises: [
          templateExercise('push', 1, { setCount: 4, target: 12, rest: 90 }),
          templateExercise('push', 2, { setCount: 3, target: 10, rest: 90 }),
          templateExercise('dips', 1, { setCount: 3, target: 10, rest: 90 }),
        ],
      },
      {
        weekday: 2, name: 'Tracción intermedia',
        exercises: [
          templateExercise('pull', 2, { setCount: 4, target: 8, rest: 120 }),
          templateExercise('pull', 0, { setCount: 3, target: 12, rest: 75 }),
          templateExercise('core', 2, { setCount: 3, target: 15, rest: 60 }),
        ],
      },
      {
        weekday: 4, name: 'Pierna intermedia',
        exercises: [
          templateExercise('legs', 1, { setCount: 4, target: 10, rest: 90 }),
          templateExercise('legs', 2, { setCount: 3, target: 8, rest: 90 }),
          templateExercise('core', 1, { setCount: 3, target: 25, rest: 45 }),
        ],
      },
    ],
  },
  {
    id: 'template-skills', name: 'Calistenia · Skills', level: 'Avanzado',
    description: 'Sesiones enfocadas en habilidades y tensión corporal.',
    days: [
      {
        weekday: 0, name: 'Skills de empuje',
        exercises: [
          templateExercise('push', 5, { setCount: 4, target: 6, rest: 120 }),
          templateExercise('push', 4, { setCount: 3, target: 8, rest: 90 }),
          templateExercise('core', 0, { setCount: 3, target: 45, rest: 60 }),
        ],
      },
      {
        weekday: 3, name: 'Skills de tracción',
        exercises: [
          templateExercise('pull', 3, { setCount: 4, target: 6, rest: 120 }),
          templateExercise('pull', 1, { setCount: 3, target: 5, rest: 90 }),
          templateExercise('core', 3, { setCount: 3, target: 8, rest: 90 }),
        ],
      },
      {
        weekday: 5, name: 'Skills de pierna',
        exercises: [
          templateExercise('legs', 2, { setCount: 4, target: 6, rest: 90 }),
          templateExercise('legs', 4, { setCount: 3, target: 6, rest: 90 }),
          templateExercise('core', 2, { setCount: 4, target: 15, rest: 60 }),
        ],
      },
    ],
  },
]

export function copyTemplate(template) {
  return {
    id: id(),
    name: `${template.name} (copia)`,
    days: template.days.map(day => ({
      weekday: day.weekday,
      name: day.name,
      exercises: day.exercises.map(exercise => ({ ...exercise, id: id() })),
    })),
  }
}
