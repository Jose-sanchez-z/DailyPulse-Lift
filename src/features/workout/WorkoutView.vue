<script setup>
import { computed, inject, onMounted, onUnmounted, ref, watch } from 'vue'
import { Check, ChevronRight, Clock3, Dumbbell, Flag, Plus, Scan, Trophy, Wrench } from 'lucide-vue-next'
import {
  clock, describeSet, exerciseKey, exerciseStatus, modes, nextUp, number, relativeStrength,
  restState, setTypes, statuses, suggestionText, usesLoad, workoutPosition,
} from '../../domain/workout.js'
import SessionTools from '../calisthenics/SessionTools.vue'
import AppDialog from '../../components/AppDialog.vue'
import { keepAwake } from '../../platform/keepAwake.js'
import FocusWorkout from './FocusWorkout.vue'
import FocusSet from './FocusSet.vue'
import WorkoutRest from './WorkoutRest.vue'
import SetInput from './SetInput.vue'

const props = defineProps({
  active: Object, live: Array, timestamp: Number, bodyweight: Number,
  levelAdvice: { type: Map, default: () => new Map() },
  stagnation: { type: Map, default: () => new Map() },
})
const emit = defineEmits(['edit', 'toggle', 'add', 'rest', 'finish', 'discard', 'suggestion'])
const showTools = ref(false)
const elapsed = computed(() => Math.max(0, Math.floor((props.timestamp - props.active.startedAt) / 1000)))
const liveByExercise = computed(() => new Map(props.live.map(exercise => [exercise.key, exercise])))

function preference(key, fallback) {
  const value = ref(fallback)
  try {
    value.value = localStorage.getItem(key) ?? fallback
  } catch { /* Storage may be disabled. */ }
  watch(value, next => {
    try { localStorage.setItem(key, next) } catch { /* Keep the in-memory preference. */ }
  })
  return value
}

const view = preference('dailypulse.workoutView', 'focus')
const lockRest = preference('dailypulse.lockRest', 'true')
const locked = computed(() => lockRest.value !== 'false')
const rest = computed(() => restState(props.active, props.timestamp))
const position = computed(() => workoutPosition(props.active))
const skipped = ref(new Set())
const selected = ref(null)
const editing = ref(null)
const pending = ref(null)
const error = inject('app-error')
const celebration = ref(false)
let celebrationTimer
let allowSleep

onMounted(() => { allowSleep = keepAwake() })
onUnmounted(() => {
  allowSleep?.()
  clearTimeout(celebrationTimer)
})

// Selections and skips only override the derived order for this visit.
const exercises = computed(() => props.active.exercises)
const available = computed(() => exercises.value.filter(item => !skipped.value.has(item.id)))
const route = computed(() => skipped.value.size ? workoutPosition({ exercises: available.value }) : position.value)
const automatic = computed(() => available.value[route.value.exerciseIndex])
const current = computed(() => exercises.value.find(item => item.id === selected.value) ?? automatic.value)
const currentIndex = computed(() => exercises.value.indexOf(current.value))
const currentSet = computed(() => selected.value
  ? current.value?.sets.findIndex(set => !set.done) ?? -1
  : route.value.setIndex)
const lastSet = computed(() => route.value.completedSets + 1 === route.value.totalSets)

function select(exercise) {
  if (locked.value && rest.value.resting) return
  if (exercise) skipped.value.delete(exercise.id)
  selected.value = exercise?.id ?? null
  window.scrollTo(0, 0)
}

function skipExercise() {
  if (locked.value && rest.value.resting) return
  if (!window.confirm('¿Saltar este ejercicio? Solo se guardarán las series completadas.')) return
  skipped.value.add(current.value.id)
  select(null)
}

function changeView(value) {
  view.value = value
  window.scrollTo(0, 0)
}

// Drafts don't record completion order. After reopening, infer the previous
// checked set in routine order, before the first unchecked one if possible.
function previousSet() {
  const done = []
  exercises.value.forEach((exercise, exerciseIndex) => {
    exercise.sets.forEach((set, setIndex) => {
      if (set.done) done.push({ exerciseIndex, setIndex })
    })
  })
  const { exerciseIndex, setIndex } = position.value
  return done.findLast(item => item.exerciseIndex < exerciseIndex ||
    (item.exerciseIndex === exerciseIndex && item.setIndex < setIndex)) ?? done.at(-1)
}
const last = ref(rest.value.resting ? previousSet() : null)
const previous = computed(() => exercises.value[last.value?.exerciseIndex])
const correction = computed(() => exercises.value[editing.value?.exerciseIndex])
const exerciseCompleted = computed(() => !!previous.value && exerciseStatus(previous.value) === 'completado')
const upcoming = computed(() => {
  const item = currentSet.value >= 0 ? current.value : automatic.value
  if (!item) return 'Finalizar entrenamiento'
  if (!last.value) return item.name
  if (previous.value !== item) return item.name
  const next = nextUp(props.active, last.value)
  // List mode allows sets to be checked out of order.
  const index = item.sets.findIndex(set => !set.done)
  const values = next?.type === 'set' && next.setIndex === index ? next : item.sets[index]
  return `Serie ${index + 1} · ${describeSet(values, item.mode)}`
})

function toggle(i, j) {
  if (pending.value) return
  const exercise = exercises.value[i]
  const set = exercise.sets[j]
  const undoRest = set.done && i === last.value?.exerciseIndex && j === last.value?.setIndex
  if (rest.value.resting && locked.value && !undoRest) return
  const finalSet = view.value === 'list'
    ? position.value.completedSets + 1 === position.value.totalSets
    : lastSet.value
  pending.value = { i, j, done: !set.done }
  const clearRest = undoRest || (!set.done && (finalSet || exercise.rest === 0))
  emit('toggle', exercise.id, set.id, clearRest)
}

watch(error, message => { if (message) pending.value = null })
watch(exercises, items => {
  if (!pending.value) return
  const { i, j, done } = pending.value
  if (items[i]?.sets[j]?.done !== done) return
  pending.value = null
  editing.value = null
  skipped.value.delete(items[i].id)
  if (done) {
    last.value = { exerciseIndex: i, setIndex: j }
    if (exerciseStatus(items[i]) === 'completado') selected.value = null
  } else {
    if (last.value?.exerciseIndex === i && last.value.setIndex === j) last.value = null
    selected.value = items[i].id
  }
  if (view.value !== 'list' || (done && !locked.value)) window.scrollTo(0, 0)
})

watch(() => rest.value.resting, (now, before) => {
  if (now || !before || !exerciseCompleted.value || position.value.finished) return
  celebration.value = true
  clearTimeout(celebrationTimer)
  celebrationTimer = setTimeout(() => { celebration.value = false }, 1200)
})

function deltaText(value, unit) {
  return `${value > 0 ? '+' : ''}${number.format(value)} ${unit}`
}

function adviceFor(exercise) {
  return props.levelAdvice?.get(exerciseKey(exercise))
}

function relativeFor(exercise) {
  const result = liveByExercise.value.get(exerciseKey(exercise))
  if (!result || !props.bodyweight || !usesLoad(exercise.mode)) return null
  return relativeStrength(result.stats.best, props.bodyweight)
}
</script>

<template>
  <WorkoutRest v-if="rest.resting" :key="String(locked)" :locked="locked" :remaining="rest.remaining"
    :duration="previous?.rest ?? rest.remaining" :completed="exerciseCompleted"
    :upcoming="upcoming" :can-edit="Boolean(last)" @rest="emit('rest', $event)" @correct="editing = last" />

  <FocusWorkout v-if="view !== 'list'" :active="active" :elapsed="elapsed" :position="position"
    :index="currentIndex" :set-index="currentSet" :last-set="lastSet" :live="live"
    :advice="current && adviceFor(current)" :stagnation="current && stagnation.get(exerciseKey(current))"
    :resting="rest.resting" :locked="locked" :busy="Boolean(pending)" @lock="lockRest = String(!locked)" @list="changeView('list')"
    @tools="showTools = true" @discard="emit('discard')" @finish="emit('finish')"
    @select="select" @skip="skipExercise" @correct="editing = { exerciseIndex: currentIndex, setIndex: $event }"
    @edit="(...args) => emit('edit', ...args)" @add="emit('add', current.id)"
    @suggestion="emit('suggestion', current.id)" @complete="toggle(currentIndex, currentSet)" />
  <section v-else class="workout-page">
    <div class="page-heading workout-heading focus-list-heading">
      <div><div class="eyebrow"><Dumbbell :size="16" /> {{ active.routineName }}</div><h1>{{ active.dayName }}</h1></div>
      <div class="heading-actions">
        <button class="button button-outline" @click="changeView('focus')"><Scan :size="16" /> Modo enfoque</button>
        <button class="button button-outline" @click="showTools = true"><Wrench :size="16" /> Herramientas</button>
        <div class="elapsed"><Clock3 :size="18" /><span aria-label="Tiempo de sesión">{{ clock(elapsed) }}</span></div>
      </div>
    </div>
    <div class="stack">
      <article v-for="(exercise, i) in active.exercises" :key="exercise.id" class="panel workout-card">
        <div class="exercise-heading">
          <div><h2>{{ exercise.name }}</h2><p>{{ modes[exercise.mode].label }} · {{ exercise.rest }} s de descanso</p></div>
          <div v-if="liveByExercise.has(exerciseKey(exercise))" class="badges">
            <template v-for="result in [liveByExercise.get(exerciseKey(exercise))]" :key="result.key">
              <span class="badge" :class="result.status">
                {{ statuses[result.status] }}<template v-if="result.delta !== null"> · {{ deltaText(result.delta, modes[exercise.mode].unit) }}</template>
              </span>
              <span v-if="result.marks.some(mark => mark.improved)" class="badge above"><Trophy :size="14" /> Nuevo PR</span>
            </template>
          </div>
        </div>

        <p v-if="adviceFor(exercise)" class="advice-banner" :class="adviceFor(exercise).type">
          {{ adviceFor(exercise).message }}
        </p>

        <div v-if="exercise.suggestion" class="suggestion-row">
          <span class="badge suggested">
            Sugerido: {{ suggestionText(exercise.suggestion, exercise.mode) }}
            <template v-if="exercise.suggestion.kind === 'decrease'"> · baja</template>
            <template v-else-if="exercise.suggestion.kind === 'maintain'"> · mantén</template>
          </span>
          <button class="button button-outline small-button" @click="emit('suggestion', exercise.id)">Aplicar</button>
        </div>

        <p class="previous"><strong>Última vez</strong>
          {{ exercise.previous.length ? exercise.previous.map(set => describeSet(set, exercise.mode)).join(' · ') : 'Sin series registradas' }}</p>
        <div v-if="liveByExercise.has(exerciseKey(exercise))" class="live-metrics">
          <template v-for="result in [liveByExercise.get(exerciseKey(exercise))]" :key="result.key">
            <span>{{ exercise.mode === 'weight' || exercise.mode === 'lastre' || exercise.mode === 'assisted' ? 'Volumen' : 'Total' }} {{ number.format(result.stats.total) }} {{ modes[exercise.mode].unit }}</span>
            <span v-if="usesLoad(exercise.mode)">1RM estimado {{ number.format(result.stats.best) }} kg
              <template v-if="result.deltaBest">({{ deltaText(result.deltaBest, 'kg') }})</template>
            </span>
            <span v-else>Mejor serie {{ number.format(result.stats.best) }} {{ modes[exercise.mode].unit }}</span>
            <span v-if="relativeFor(exercise)">Fuerza relativa {{ number.format(relativeFor(exercise)) }} × PC</span>
          </template>
        </div>

        <div class="set-table" :class="{ 'with-weight': usesLoad(exercise.mode) }">
          <div class="set-row set-header" aria-hidden="true"><span>Serie</span><span v-if="usesLoad(exercise.mode)">Peso (kg)</span>
            <span>{{ modes[exercise.mode].target }}</span><span>✓</span></div>
          <div v-for="(set, index) in exercise.sets" :key="set.id" class="set-item"
            :class="{ 'set-done': set.done, 'set-warmup': set.type === 'warmup' }">
            <div class="set-row">
              <span>{{ index + 1 }}</span>
              <SetInput v-if="usesLoad(exercise.mode)" :model-value="set.weight" :label="'Peso de serie ' + (index + 1)"
                :min="0" :max="9999" :step="0.5" @update:model-value="emit('edit', exercise.id, set.id, 'weight', $event)" />
              <SetInput :model-value="set.amount" :label="modes[exercise.mode].target + ' de serie ' + (index + 1)"
                :min="1" :max="99999" :step="1" @update:model-value="emit('edit', exercise.id, set.id, 'amount', $event)" />
              <button class="set-check checkbox" :aria-label="'Completar serie ' + (index + 1)" :aria-pressed="set.done"
                :disabled="Boolean(pending)" @click="toggle(i, index)">
                <Check v-if="set.done" :size="20" :stroke-width="3" />
              </button>
            </div>
            <div class="set-meta">
              <label>Tipo
                <select class="mini-select" :value="set.type"
                  @change="emit('edit', exercise.id, set.id, 'type', $event.target.value)">
                  <option v-for="(label, key) in setTypes" :key="key" :value="key">{{ label }}</option>
                </select>
              </label>
              <label>RPE
                <select class="mini-select" :value="set.rpe ?? ''"
                  @change="emit('edit', exercise.id, set.id, 'rpe', $event.target.value === '' ? null : Number($event.target.value))">
                  <option value="">—</option>
                  <option v-for="value in 10" :key="value" :value="value">{{ value }}</option>
                </select>
              </label>
              <label>TUT (s)
                <input class="mini-input" type="number" inputmode="numeric" min="0" max="9999" placeholder="—"
                  :value="set.tut ?? ''"
                  @change="emit('edit', exercise.id, set.id, 'tut', $event.target.value === '' ? null : Math.max(0, Math.round(Number($event.target.value))))">
              </label>
            </div>
          </div>
        </div>
        <button class="button ghost" @click="emit('add', exercise.id)"><Plus :size="17" /> Añadir serie</button>
      </article>
    </div>
    <div class="workout-actions">
      <button class="button ghost danger" @click="emit('discard')">Descartar sesión</button>
      <button class="button primary" :disabled="!position.completedSets" @click="emit('finish')"><Flag :size="18" /> Finalizar Entrenamiento <ChevronRight :size="16" /></button>
    </div>
  </section>
  <SessionTools v-if="showTools" @close="showTools = false" />
  <AppDialog v-if="correction" class="focus-sheet" :title="'Corregir serie ' + (editing.setIndex + 1)" @close="editing = null">
    <strong>{{ correction.name }}</strong>
    <p v-if="rest.resting" role="timer">Descanso · {{ clock(rest.remaining) }}</p>
    <FocusSet :exercise="correction" :index="editing.setIndex" @edit="(...args) => emit('edit', ...args)" />
    <button class="button primary" @click="editing = null">Listo</button>
    <button class="button ghost danger" :disabled="Boolean(pending)" @click="toggle(editing.exerciseIndex, editing.setIndex)">Desmarcar serie</button>
  </AppDialog>
  <div v-if="celebration" class="focus-celebration" role="status">¡Ejercicio completado!</div>
</template>
