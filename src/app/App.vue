<script setup>
import { computed, onMounted, onUnmounted, provide, ref } from 'vue'
import { Activity, BarChart3, CalendarCheck, Dumbbell, HardDrive } from 'lucide-vue-next'
import Brand from '../components/Brand.vue'
import TodayView from '../features/habits/TodayView.vue'
import RoutinesView from '../features/routines/RoutinesView.vue'
import ProgressView from '../features/progress/ProgressView.vue'
import CalisthenicsView from '../features/calisthenics/CalisthenicsView.vue'
import WorkoutView from '../features/workout/WorkoutView.vue'
import SessionSummary from '../features/workout/SessionSummary.vue'
import { dateKey } from '../domain/calendar.js'
import {
  completeWorkout, createWorkout, evaluate, exerciseKey, id, latestBodyweight, newSet, projectHistory, usesLoad,
} from '../domain/workout.js'
import { addHabitAmount as addHabitAmountState, defaultHabitFields, toggleHabit as toggleHabitState } from '../domain/habits.js'
import { stagnationReport } from '../domain/progress.js'
import {
  addSkillHolds, levelUpSkill, progressionAdvice, setSkillLevel,
} from '../domain/calisthenics.js'
import { beep } from '../platform/sound.js'
import { feedback } from '../platform/feedback.js'
import { cancelRestNotification, scheduleRestNotification } from '../platform/notifications.js'
import { useAppState } from './useAppState.js'

const tabs = [
  { id: 'today', name: 'Hoy', icon: CalendarCheck },
  { id: 'routines', name: 'Rutinas', icon: Dumbbell },
  { id: 'calisthenics', name: 'Calistenia', icon: Activity },
  { id: 'progress', name: 'Progreso', icon: BarChart3 },
]
const { state, error, refresh, save } = useAppState()
provide('app-error', error)
const tab = ref('today')
const showing = ref(null)
const summaryView = ref(null)
const justFinished = ref(false)
const timestamp = ref(Date.now())
const calendar = ref(new Date())
const restNotice = ref(false)
let timer
let noticeTimer
let finishing = false
let clearingRest = false

const bodyweightList = computed(() => state.value?.settings?.bodyweight ?? [])
const latestWeight = computed(() => latestBodyweight(bodyweightList.value))
const history = computed(() => projectHistory(state.value?.sessions ?? [], bodyweightList.value))
const active = computed(() => state.value?.active)
const live = computed(() => active.value
  ? evaluate(active.value.exercises, history.value.latest, history.value.records, latestWeight.value ?? 0)
  : [])
const details = computed(() => state.value?.sessions.find(session => session.id === showing.value))
const stagnation = computed(() => stagnationReport(state.value?.sessions ?? [], bodyweightList.value))
const levelAdvice = computed(() => progressionAdvice(state.value?.sessions ?? []))

function navigate(next) {
  tab.value = next
  showing.value = null
  error.value = ''
  window.scrollTo(0, 0)
}

async function selectTab(next) {
  if (summaryView.value && !await summaryView.value.flushNotes()) return
  navigate(next)
}

function openSession(sessionId, finished = false) {
  navigate('progress')
  showing.value = sessionId
  justFinished.value = finished
}

function toggleHabit(habitId, date) {
  return save(next => {
    const habit = next.habits.find(item => item.id === habitId)
    if (!habit) return false
    toggleHabitState(habit, date)
  })
}

function addHabitAmount(habitId, date, delta) {
  return save(next => {
    const habit = next.habits.find(item => item.id === habitId)
    if (!habit) return false
    addHabitAmountState(habit, date, delta)
  })
}

function saveHabit(habitId, changes) {
  return save(next => {
    if (!habitId) next.habits.push({ ...defaultHabitFields, ...changes, id: id(), dates: [], log: [] })
    else {
      const habit = next.habits.find(item => item.id === habitId)
      if (habit) Object.assign(habit, changes)
    }
  })
}

function deleteHabit(habitId) {
  return save(next => { next.habits = next.habits.filter(habit => habit.id !== habitId) })
}

function saveRoutine(routine) {
  return save(next => {
    const index = next.routines.findIndex(item => item.id === routine.id)
    if (index < 0) next.routines.push(routine)
    else next.routines.splice(index, 1, routine)
  })
}

function deleteRoutine(routineId) {
  return save(next => { next.routines = next.routines.filter(routine => routine.id !== routineId) })
}

async function startWorkout(routineId, weekday) {
  const saved = await save(next => {
    if (next.active) return false
    const plan = next.routines.find(item => item.id === routineId)
    const day = plan?.days.find(item => item.weekday === weekday)
    if (!day) throw new Error('Este día de entrenamiento ya no está disponible.')
    next.active = createWorkout(plan, day, projectHistory(next.sessions, next.settings?.bodyweight ?? []).latest)
  })
  if (saved) {
    tick()
    window.scrollTo(0, 0)
  }
}

async function changeActive(change) {
  const sessionId = active.value?.id
  if (!sessionId || finishing) return false
  return save(next => {
    if (next.active?.id !== sessionId) return false
    return change(next.active, next)
  })
}

async function syncRestNotification() {
  const deadline = active.value?.restEndsAt
  if (deadline && deadline > Date.now()) await scheduleRestNotification(deadline)
  else await cancelRestNotification()
}

async function changeSet(exerciseId, setId, modify, clearRest = false) {
  let checked = false
  let pr = false
  const saved = await changeActive((workout, next) => {
    const exercise = workout.exercises.find(item => item.id === exerciseId)
    const set = exercise?.sets.find(item => item.id === setId)
    if (!set) return false
    checked = modify(set)
    if (clearRest) workout.restEndsAt = null
    else if (checked) workout.restEndsAt = Date.now() + exercise.rest * 1000
    if (!set.done) return
    const bwList = next.settings?.bodyweight ?? []
    const { latest, records } = projectHistory(next.sessions, bwList)
    const key = exerciseKey(exercise)
    const result = evaluate(workout.exercises.filter(item => exerciseKey(item) === key), latest, records,
      latestBodyweight(bwList) ?? 0)[0]
    for (const mark of (result?.marks ?? []).filter(mark => mark.improved)) {
      const alert = JSON.stringify([exercise.exerciseId, exercise.mode, mark.metric])
      if (!workout.alerts.includes(alert)) {
        workout.alerts.push(alert)
        pr = true
      }
    }
  })
  if (saved) await syncRestNotification()
  if (saved && checked) feedback('set')
  if (saved && pr) feedback('record')
  if (saved && checked) tick()
}

function editSet(exerciseId, setId, key, value) {
  return changeSet(exerciseId, setId, set => {
    set[key] = value
    return false
  })
}

function toggleSet(exerciseId, setId, clearRest = false) {
  return changeSet(exerciseId, setId, set => {
    set.done = !set.done
    return set.done
  }, clearRest)
}

function applySuggestion(exerciseId) {
  return changeActive(workout => {
    const exercise = workout.exercises.find(item => item.id === exerciseId)
    const suggestion = exercise?.suggestion
    if (!suggestion) return false
    for (const set of exercise.sets) {
      if (set.type === 'warmup') continue
      if (usesLoad(exercise.mode)) set.weight = suggestion.weight
      set.amount = suggestion.amount
    }
    return true
  })
}

function addSet(exerciseId) {
  return changeActive(workout => {
    const exercise = workout.exercises.find(item => item.id === exerciseId)
    if (!exercise) return false
    const previous = exercise.previous[exercise.previousOffset + exercise.sets.length]
    exercise.sets.push(newSet(exercise, previous ?? exercise.sets.at(-1)))
  })
}

async function adjustRest(seconds) {
  const saved = await changeActive(workout => {
    if (workout.restEndsAt === null) return false
    workout.restEndsAt = seconds === null ? null : workout.restEndsAt + seconds * 1000
  })
  if (saved) {
    await syncRestNotification()
    tick()
  }
}

async function tick() {
  timestamp.value = Date.now()
  const currentDate = new Date(timestamp.value)
  if (dateKey(calendar.value) !== dateKey(currentDate)) calendar.value = currentDate
  const deadline = active.value?.restEndsAt
  if (deadline == null || deadline > timestamp.value || document.hidden || clearingRest || finishing) return
  clearingRest = true
  let expired = false
  const saved = await changeActive(workout => {
    if (workout.restEndsAt !== deadline) return false
    workout.restEndsAt = null
    expired = true
  })
  clearingRest = false
  if (saved && expired) {
    cancelRestNotification()
    feedback('rest')
    beep()
    restNotice.value = true
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => { restNotice.value = false }, 3500)
  }
}

async function finish() {
  const sessionId = active.value?.id
  if (!sessionId || finishing) return
  finishing = true
  const saved = await save(next => {
    if (next.sessions.some(session => session.id === sessionId) || next.active?.id !== sessionId) return false
    next.sessions.push(completeWorkout(next.active))
    next.active = null
  })
  finishing = false
  if (saved && state.value.sessions.some(session => session.id === sessionId)) {
    cancelRestNotification()
    restNotice.value = false
    openSession(sessionId, true)
  }
}

function discard() {
  if (window.confirm('¿Descartar esta sesión y todas sus series?')) {
    cancelRestNotification()
    changeActive((workout, next) => { next.active = null })
  }
}

function saveNotes(sessionId, notes) {
  return save(next => {
    const session = next.sessions.find(item => item.id === sessionId)
    if (!session) throw new Error('Esta sesión ya no está disponible.')
    session.notes = notes
  })
}

function importState(imported) {
  cancelRestNotification()
  return save(next => {
    const { habits, routines, sessions, active, settings, skills, maxReps } = imported
    Object.assign(next, { habits, routines, sessions, active, settings, skills, maxReps })
  })
}

function markBackup() {
  return save(next => {
    next.settings ??= { lastBackupAt: null, bodyweight: [] }
    next.settings.lastBackupAt = Date.now()
  })
}

function addBodyweight(entry) {
  return save(next => {
    next.settings ??= { lastBackupAt: null, bodyweight: [] }
    const list = next.settings.bodyweight.filter(item => item.date !== entry.date)
    list.push({ date: entry.date, kg: Math.round(Number(entry.kg) * 100) / 100 })
    list.sort((a, b) => a.date.localeCompare(b.date))
    next.settings.bodyweight = list
  })
}

async function recordSkillHolds(skillId, holds) {
  let outcome = null
  const saved = await save(next => {
    const index = next.skills.findIndex(skill => skill.id === skillId)
    if (index < 0) return false
    outcome = addSkillHolds(next.skills[index], holds)
    next.skills[index] = outcome.skill
  })
  return saved ? outcome : null
}

function upgradeSkill(skillId) {
  return save(next => {
    const index = next.skills.findIndex(skill => skill.id === skillId)
    if (index < 0) return false
    next.skills[index] = levelUpSkill(next.skills[index])
  })
}

function changeSkillLevel(skillId, levelIndex) {
  return save(next => {
    const index = next.skills.findIndex(skill => skill.id === skillId)
    if (index < 0) return false
    next.skills[index] = setSkillLevel(next.skills[index], levelIndex)
  })
}

function addMaxReps(entry) {
  return save(next => {
    next.maxReps ??= []
    next.maxReps.push({ id: id(), date: entry.date, name: entry.name.trim(), reps: Number(entry.reps) })
  })
}

function onVisibilityChange() {
  const deadline = active.value?.restEndsAt
  if (document.hidden) {
    if (deadline && deadline > Date.now()) scheduleRestNotification(deadline)
  } else {
    cancelRestNotification()
  }
  tick()
}

onMounted(() => {
  timer = setInterval(tick, 350)
  document.addEventListener('visibilitychange', onVisibilityChange)
})
onUnmounted(() => {
  clearInterval(timer)
  clearTimeout(noticeTimer)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})
</script>

<template>
  <header class="topbar">
    <div class="topbar-inner">
      <Brand />
      <span v-if="state && !active" class="storage-status"><HardDrive :size="15" /> Datos en este dispositivo</span>
    </div>
  </header>
  <main class="shell" :class="{ 'session-shell': active }">
    <div v-if="error" class="notice error global-error" role="alert">{{ error }}
      <button v-if="!state" class="button button-outline" @click="refresh">Reintentar</button>
    </div>
    <p v-if="!state && !error" class="empty">Abriendo tus datos…</p>

    <template v-if="state">
      <WorkoutView v-if="active" :key="active.id" :active="active" :live="live" :timestamp="timestamp"
        :bodyweight="latestWeight" :level-advice="levelAdvice" :stagnation="stagnation"
        @edit="editSet" @toggle="toggleSet" @add="addSet" @rest="adjustRest" @finish="finish" @discard="discard"
        @suggestion="applySuggestion" />
      <SessionSummary v-else-if="details" ref="summaryView" :key="details.id" :session="details" :summary="history.summaries.get(details.id)"
        :save-notes="saveNotes" :just-finished="justFinished" :stagnation="stagnation" :level-advice="levelAdvice"
        :bodyweight="latestWeight" @close="navigate('progress')" />
      <TodayView v-else-if="tab === 'today'" :date="calendar" :habits="state.habits" :routines="state.routines"
        :sessions="state.sessions" :save-habit="saveHabit" :delete-habit="deleteHabit" :add-amount="addHabitAmount"
        @toggle="toggleHabit" @start="startWorkout" @routines="navigate('routines')" />
      <RoutinesView v-else-if="tab === 'routines'" :routines="state.routines" :sessions="state.sessions"
        :save-routine="saveRoutine" :delete-routine="deleteRoutine" @start="startWorkout" />
      <CalisthenicsView v-else-if="tab === 'calisthenics'" :skills="state.skills" :max-reps="state.maxReps"
        :sessions="state.sessions" :record-holds="recordSkillHolds" :level-up="upgradeSkill" :set-level="changeSkillLevel"
        :add-max-reps="addMaxReps" />
      <ProgressView v-else :state="state" :records="history.records" :import-state="importState"
        :mark-backup="markBackup" :add-bodyweight="addBodyweight" :stagnation="stagnation" @session="openSession" />
    </template>
  </main>
  <nav v-if="state && !active" class="bottom-nav" aria-label="Navegación principal">
    <div class="bottom-inner">
      <button v-for="item in tabs" :key="item.id" :aria-current="tab === item.id ? 'page' : undefined" @click="selectTab(item.id)">
        <component :is="item.icon" :size="21" />
        {{ item.name }}
      </button>
    </div>
  </nav>
  <div v-if="active && restNotice" class="toast" role="status" aria-live="polite">Descanso terminado</div>
</template>
