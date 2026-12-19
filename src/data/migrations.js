import { defaultSkills } from '../domain/calisthenics.js'
import { defaultMuscleGroup } from '../domain/workout.js'

export const CURRENT_VERSION = 2

const exerciseDefaults = exercise => ({
  ...exercise,
  muscleGroup: exercise.muscleGroup ?? defaultMuscleGroup,
  progressionId: exercise.progressionId ?? null,
  level: exercise.level ?? 0,
})

const setDefaults = set => ({
  ...set,
  type: set.type ?? 'normal',
  rpe: set.rpe ?? null,
  tut: set.tut ?? null,
})

const workoutDefaults = workout => ({
  ...workout,
  exercises: (workout.exercises ?? []).map(exercise => ({
    ...exerciseDefaults(exercise),
    sets: (exercise.sets ?? []).map(setDefaults),
  })),
})

const draftDefaults = draft => ({
  ...workoutDefaults(draft),
  exercises: workoutDefaults(draft).exercises.map(exercise => ({
    ...exercise,
    suggestion: exercise.suggestion ?? null,
  })),
})

const habitDefaults = habit => ({
  ...habit,
  weeklyTarget: habit.weeklyTarget ?? 0,
  dailyTarget: habit.dailyTarget ?? 0,
  unit: habit.unit ?? '',
  step: habit.step ?? 1,
  log: habit.log ?? [],
})

export function migrateState(state) {
  if (!state || typeof state !== 'object' || state.version !== 1) return state
  return {
    version: CURRENT_VERSION,
    revision: state.revision,
    habits: (state.habits ?? []).map(habitDefaults),
    routines: (state.routines ?? []).map(routine => ({
      ...routine,
      days: (routine.days ?? []).map(day => ({
        ...day,
        exercises: (day.exercises ?? []).map(exerciseDefaults),
      })),
    })),
    sessions: (state.sessions ?? []).map(workoutDefaults),
    active: state.active ? draftDefaults(state.active) : null,
    settings: { lastBackupAt: null, bodyweight: [] },
    skills: defaultSkills(),
    maxReps: [],
  }
}
