<script setup>
import { computed } from 'vue'
import { Check, ChevronRight, Clock3, Dumbbell, Flag, Plus, Timer, Trophy } from 'lucide-vue-next'
import { clock, describeSet, exerciseKey, modes, number, statuses } from '../../domain/workout.js'
import SetInput from './SetInput.vue'

const props = defineProps({ active: Object, live: Array, timestamp: Number })
const emit = defineEmits(['edit', 'toggle', 'add', 'rest', 'finish', 'discard'])
const elapsed = computed(() => Math.max(0, Math.floor((props.timestamp - props.active.startedAt) / 1000)))
const remaining = computed(() => Math.max(0, Math.ceil((props.active.restEndsAt - props.timestamp) / 1000)))
const liveByExercise = computed(() => new Map(props.live.map(exercise => [exercise.key, exercise])))
const doneSets = computed(() => props.active.exercises.reduce((total, exercise) =>
  total + exercise.sets.filter(set => set.done).length, 0))

function deltaText(value, unit) {
  return `${value > 0 ? '+' : ''}${number.format(value)} ${unit}`
}
</script>

<template>
  <section class="workout-page" :class="{ resting: remaining }">
    <div class="page-heading workout-heading">
      <div><div class="eyebrow"><Dumbbell :size="16" /> {{ active.routineName }}</div><h1>{{ active.dayName }}</h1></div>
      <div class="elapsed"><Clock3 :size="18" /><span aria-label="Tiempo de sesión">{{ clock(elapsed) }}</span></div>
    </div>
    <div class="stack">
      <article v-for="exercise in active.exercises" :key="exercise.id" class="panel workout-card">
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
        <p class="previous"><strong>Última vez</strong>
          {{ exercise.previous.length ? exercise.previous.map(set => describeSet(set, exercise.mode)).join(' · ') : 'Sin series registradas' }}</p>
        <div v-if="liveByExercise.has(exerciseKey(exercise))" class="live-metrics">
          <template v-for="result in [liveByExercise.get(exerciseKey(exercise))]" :key="result.key">
            <span>{{ exercise.mode === 'weight' ? 'Volumen' : 'Total' }} {{ number.format(result.stats.total) }} {{ modes[exercise.mode].unit }}</span>
            <span v-if="exercise.mode === 'weight'">1RM estimado {{ number.format(result.stats.best) }} kg
              <template v-if="result.deltaBest">({{ deltaText(result.deltaBest, 'kg') }})</template>
            </span>
          </template>
        </div>

        <div class="set-table" :class="{ 'with-weight': exercise.mode === 'weight' }">
          <div class="set-row set-header" aria-hidden="true"><span>Serie</span><span v-if="exercise.mode === 'weight'">Peso (kg)</span>
            <span>{{ modes[exercise.mode].target }}</span><span>✓</span></div>
          <div v-for="(set, index) in exercise.sets" :key="set.id" class="set-row" :class="{ 'set-done': set.done }">
            <span>{{ index + 1 }}</span>
            <SetInput v-if="exercise.mode === 'weight'" :model-value="set.weight" :label="'Peso de serie ' + (index + 1)"
              :min="0" :max="9999" :step="0.5" @update:model-value="emit('edit', exercise.id, set.id, 'weight', $event)" />
            <SetInput :model-value="set.amount" :label="modes[exercise.mode].target + ' de serie ' + (index + 1)"
              :min="1" :max="99999" :step="1" @update:model-value="emit('edit', exercise.id, set.id, 'amount', $event)" />
            <button class="set-check checkbox" :aria-label="'Completar serie ' + (index + 1)" :aria-pressed="set.done"
              @click="emit('toggle', exercise.id, set.id)">
              <Check v-if="set.done" :size="20" :stroke-width="3" />
            </button>
          </div>
        </div>
        <button class="button ghost" @click="emit('add', exercise.id)"><Plus :size="17" /> Añadir serie</button>
      </article>
    </div>
    <div class="workout-actions">
      <button class="button ghost danger" @click="emit('discard')">Descartar sesión</button>
      <button class="button primary" :disabled="!doneSets" @click="emit('finish')"><Flag :size="18" /> Finalizar Entrenamiento <ChevronRight :size="16" /></button>
    </div>

    <aside v-if="remaining" class="rest-panel panel" aria-label="Temporizador de descanso">
      <div class="rest-time"><Timer :size="20" /><div><span>Descanso</span><strong>{{ clock(remaining) }}</strong></div></div>
      <div class="rest-actions">
        <button class="button button-outline" @click="emit('rest', -15)">−15 s</button>
        <button class="button button-outline" @click="emit('rest', 30)">+30 s</button>
        <button class="button button-outline" @click="emit('rest', null)">Saltar</button>
      </div>
    </aside>
  </section>
</template>
