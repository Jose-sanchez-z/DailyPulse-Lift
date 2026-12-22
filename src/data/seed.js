import { habitFields } from '../domain/habitSchedule.js'
import { defaultSkills } from '../domain/calisthenics.js'
import { id } from '../domain/workout.js'

export const habitIcons = {
  water: 'Agua', movement: 'Movimiento', sleep: 'Sueño',
  reading: 'Lectura', focus: 'Enfoque', nutrition: 'Nutrición',
}

export function makeExercise(name = '', mode = 'weight', target = 10, extra = {}) {
  return {
    id: id(), exerciseId: id(), name, mode, target, setCount: 3, rest: 90,
    muscleGroup: 'cuerpo completo', progressionId: null, level: 0, ...extra,
  }
}

export function makeHabit(name, icon, goal, extra = {}) {
  return {
    ...habitFields({}), id: id(), name, icon, goal, dates: [],
    weeklyTarget: 0, dailyTarget: 0, unit: '', step: 1, log: [], ...extra,
  }
}

export function createInitialState() {
  return {
    version: 3, medals: [],
    revision: 0,
    habits: [
      makeHabit('Tomar agua', 'water', '2 litros al día'),
      makeHabit('Mover el cuerpo', 'movement', '30 minutos de actividad'),
      makeHabit('Dormir bien', 'sleep', '8 horas de descanso'),
    ],
    routines: [{
      id: id(), name: 'Fuerza & Calistenia 3 Días',
      days: [
        { weekday: 0, name: 'Empuje', exercises: [
          makeExercise('Press de banca', 'weight', 8, { muscleGroup: 'pecho' }),
          makeExercise('Flexiones', 'reps', 12, { muscleGroup: 'pecho' }),
        ] },
        { weekday: 3, name: 'Tirón + Core', exercises: [
          makeExercise('Remo con mancuerna', 'weight', 10, { muscleGroup: 'espalda' }),
          makeExercise('Dominadas', 'reps', 8, { muscleGroup: 'espalda' }),
          makeExercise('Plancha', 'time', 45, { muscleGroup: 'core' }),
        ] },
        { weekday: 5, name: 'Pierna', exercises: [
          makeExercise('Sentadilla', 'weight', 8, { muscleGroup: 'pierna' }),
          makeExercise('Zancadas', 'reps', 12, { muscleGroup: 'pierna' }),
        ] },
      ],
    }],
    sessions: [],
    active: null,
    settings: { lastBackupAt: null, bodyweight: [] },
    skills: defaultSkills(),
    maxReps: [],
  }
}
