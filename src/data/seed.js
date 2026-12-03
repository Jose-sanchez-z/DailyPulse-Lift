import { id } from '../domain/workout.js'

export const habitIcons = {
  water: 'Agua', movement: 'Movimiento', sleep: 'Sueño',
  reading: 'Lectura', focus: 'Enfoque', nutrition: 'Nutrición',
}

export function makeExercise(name = '', mode = 'weight', target = 10) {
  return { id: id(), exerciseId: id(), name, mode, target, setCount: 3, rest: 90 }
}

export function createInitialState() {
  return {
    version: 1,
    revision: 0,
    habits: [
      { id: id(), name: 'Tomar agua', icon: 'water', goal: '2 litros al día', dates: [] },
      { id: id(), name: 'Mover el cuerpo', icon: 'movement', goal: '30 minutos de actividad', dates: [] },
      { id: id(), name: 'Dormir bien', icon: 'sleep', goal: '8 horas de descanso', dates: [] },
    ],
    routines: [{
      id: id(), name: 'Fuerza & Calistenia 3 Días',
      days: [
        { weekday: 0, name: 'Empuje', exercises: [
          makeExercise('Press de banca', 'weight', 8),
          makeExercise('Flexiones', 'reps', 12),
        ] },
        { weekday: 3, name: 'Tirón + Core', exercises: [
          makeExercise('Remo con mancuerna', 'weight', 10),
          makeExercise('Dominadas', 'reps', 8),
          makeExercise('Plancha', 'time', 45),
        ] },
        { weekday: 5, name: 'Pierna', exercises: [
          makeExercise('Sentadilla', 'weight', 8),
          makeExercise('Zancadas', 'reps', 12),
        ] },
      ],
    }],
    sessions: [],
    active: null,
  }
}
