<script setup>
import { computed, onMounted, onUnmounted, provide, ref } from 'vue'
import { BarChart3, CalendarCheck, Dumbbell, HardDrive } from 'lucide-vue-next'
import Brand from '../components/Brand.vue'
import TodayView from '../features/habits/TodayView.vue'
import RoutinesView from '../features/routines/RoutinesView.vue'
import ProgressView from '../features/progress/ProgressView.vue'
import WorkoutView from '../features/workout/WorkoutView.vue'
import SessionSummary from '../features/workout/SessionSummary.vue'
import { dateKey } from '../domain/calendar.js'
import { completeWorkout, createWorkout, evaluate, exerciseKey, id, newSet, projectHistory } from '../domain/workout.js'
import { feedback } from '../platform/feedback.js'
import { useAppState } from './useAppState.js'

const tabs = [
  { id: 'today', name: 'Hoy', icon: CalendarCheck },
  { id: 'routines', name: 'Rutinas', icon: Dumbbell },
  { id: 'progress', name: 'Progreso & Ajustes', icon: BarChart3 },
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

const history = computed(() => projectHistory(state.value?.sessions ?? []))
const active = computed(() => state.value?.active)
const live = computed(() => active.value ? evaluate(active.value.exercises, history.value.latest, history.value.records) : [])
const details = computed(() => state.value?.sessions.find(session => session.id === showing.value))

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
    const index = habit.dates.indexOf(date)
    if (index >= 0) habit.dates.splice(index, 1)
    else habit.dates.push(date)
  })
}

function saveHabit(habitId, changes) {
  return save(next => {
    if (!habitId) next.habits.push({ ...changes, id: id(), dates: [] })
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
    next.active = createWorkout(plan, day, projectHistory(next.sessions).latest)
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

async function changeSet(exerciseId, setId, modify) {
  let checked = false
  let pr = false
  const saved = await changeActive((workout, next) => {
    const exercise = workout.exercises.find(item => item.id === exerciseId)
    const set = exercise?.sets.find(item => item.id === setId)
    if (!set) return false
    checked = modify(set)
    if (checked) workout.restEndsAt = Date.now() + exercise.rest * 1000
    if (!set.done) return
    const { latest, records } = projectHistory(next.sessions)
    const key = exerciseKey(exercise)
    const result = evaluate(workout.exercises.filter(item => exerciseKey(item) === key), latest, records)[0]
    for (const mark of result.marks.filter(mark => mark.improved)) {
      const alert = JSON.stringify([exercise.exerciseId, exercise.mode, mark.metric])
      if (!workout.alerts.includes(alert)) {
        workout.alerts.push(alert)
        pr = true
      }
    }
  })
  if (saved && checked) feedback('set')
  if (saved && pr) feedback('record')
  if (saved && checked) tick()
}

function editSet(exerciseId, setId, key, value) {
  return changeSet(exerciseId, setId, set => { set[key] = value })
}

function toggleSet(exerciseId, setId) {
  return changeSet(exerciseId, setId, set => {
    set.done = !set.done
    return set.done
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
  if (saved) tick()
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
    feedback('rest')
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
    restNotice.value = false
    openSession(sessionId, true)
  }
}

function discard() {
  if (window.confirm('¿Descartar esta sesión y todas sus series?')) {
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
  return save(next => {
    const { habits, routines, sessions, active } = imported
    Object.assign(next, { habits, routines, sessions, active })
  })
}

onMounted(() => {
  timer = setInterval(tick, 350)
  document.addEventListener('visibilitychange', tick)
})
onUnmounted(() => {
  clearInterval(timer)
  clearTimeout(noticeTimer)
  document.removeEventListener('visibilitychange', tick)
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
        @edit="editSet" @toggle="toggleSet" @add="addSet" @rest="adjustRest" @finish="finish" @discard="discard" />
      <SessionSummary v-else-if="details" ref="summaryView" :key="details.id" :session="details" :summary="history.summaries.get(details.id)"
        :save-notes="saveNotes" :just-finished="justFinished" @close="navigate('progress')" />
      <TodayView v-else-if="tab === 'today'" :date="calendar" :habits="state.habits" :routines="state.routines"
        :save-habit="saveHabit" :delete-habit="deleteHabit" @toggle="toggleHabit" @start="startWorkout" @routines="navigate('routines')" />
      <RoutinesView v-else-if="tab === 'routines'" :routines="state.routines" :sessions="state.sessions"
        :save-routine="saveRoutine" :delete-routine="deleteRoutine" @start="startWorkout" />
      <ProgressView v-else :state="state" :records="history.records" :import-state="importState" @session="openSession" />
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
  <div v-if="active && restNotice" class="toast" role="status">Descanso terminado</div>
</template>
