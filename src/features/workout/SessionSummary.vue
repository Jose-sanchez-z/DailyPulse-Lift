<script setup>
import { computed, ref } from 'vue'
import { AlertTriangle, ArrowLeft, Check, Clock3, Dumbbell, Trophy } from 'lucide-vue-next'
import {
  clock, describeSet, modes, number, recordLabels, relativeStrength, round, statuses, usesLoad,
} from '../../domain/workout.js'

const props = defineProps({
  session: Object, summary: Object, saveNotes: Function, justFinished: Boolean,
  stagnation: { type: Map, default: () => new Map() },
  levelAdvice: { type: Map, default: () => new Map() },
  bodyweight: { type: Number, default: null },
})
const emit = defineEmits(['close'])
const notes = ref(props.session.notes)
const saving = ref(false)
const saved = ref(false)
const duration = computed(() => clock(Math.floor((props.session.endedAt - props.session.startedAt) / 1000)))
const counts = computed(() => Object.keys(statuses).map(status => ({
  status, count: props.summary.exercises.filter(item => item.status === status).length,
})))
const date = computed(() => new Date(props.session.startedAt).toLocaleDateString('es-CO', { dateStyle: 'long' }))
const marks = computed(() => props.summary.exercises.flatMap(item => item.marks.map(mark => ({ ...mark, item }))))
const hasLoad = computed(() => props.summary.exercises.some(item => usesLoad(item.mode)))
const loadVolume = computed(() => round((props.summary.totals.weight ?? 0) + (props.summary.totals.lastre ?? 0) + (props.summary.totals.assisted ?? 0)))
const warnings = computed(() => props.summary.exercises.map(item => ({
  item,
  stagnation: props.stagnation?.get(item.key),
  advice: props.levelAdvice?.get(item.key),
})).filter(entry => entry.stagnation || entry.advice))

function relativeFor(item) {
  if (!usesLoad(item.mode) || !props.bodyweight) return null
  return relativeStrength(item.stats.best, props.bodyweight)
}

async function submit() {
  if (saving.value) return
  saving.value = true
  saved.value = await props.saveNotes(props.session.id, notes.value.trim())
  saving.value = false
}

async function flushNotes() {
  if (saving.value) return false
  if (notes.value.trim() === props.session.notes) return true
  await submit()
  return saved.value
}

async function close() {
  if (await flushNotes()) emit('close')
}

defineExpose({ flushNotes })
</script>

<template>
  <section class="summary-page">
    <button class="button ghost back-button" @click="close"><ArrowLeft :size="18" /> Volver a progreso</button>
    <div class="page-heading">
      <div class="eyebrow"><Check v-if="justFinished" :size="16" />{{ justFinished ? 'Entrenamiento guardado' : date }}</div>
      <h1>{{ session.dayName }}</h1><p>{{ session.routineName }}</p>
    </div>
    <div class="summary-stats">
      <div class="panel"><Clock3 :size="20" /><strong>{{ duration }}</strong><span>Duración</span></div>
      <div v-if="hasLoad" class="panel"><Dumbbell :size="20" />
        <strong>{{ number.format(loadVolume) }} kg</strong><span>Volumen total</span></div>
      <div v-if="summary.exercises.some(item => item.mode === 'reps')" class="panel"><strong>{{ number.format(summary.totals.reps) }}</strong><span>Reps de calistenia</span></div>
      <div v-if="summary.exercises.some(item => item.mode === 'time')" class="panel"><strong>{{ number.format(summary.totals.time) }} s</strong><span>Tiempo registrado</span></div>
    </div>
    <div class="badges summary-counts">
      <span v-for="{ status, count } in counts" :key="status" class="badge" :class="status">{{ statuses[status] }} · {{ count }}</span>
    </div>
    <section v-if="warnings.length" class="panel summary-panel">
      <h2><AlertTriangle :size="21" /> Avisos</h2>
      <ul class="detail-list">
        <li v-for="{ item, stagnation, advice } in warnings" :key="'w-' + item.key">
          <div>
            <strong>{{ item.name }}</strong>
            <small v-if="advice">{{ advice.message }}</small>
            <small v-if="stagnation">{{ stagnation.label }} (3 sesiones sin progreso)</small>
          </div>
        </li>
      </ul>
    </section>
    <section v-if="marks.length" class="panel summary-panel">
      <h2><Trophy :size="21" /> Récords de la sesión</h2>
      <ul class="detail-list">
        <li v-for="{ metric, value, item, improved } in marks" :key="item.key + metric">
          <div><strong>{{ item.name }}</strong><small>{{ improved ? 'Nuevo PR' : 'Marca inicial' }} · {{ recordLabels[metric] }}</small></div>
          <strong>{{ number.format(value) }} {{ modes[item.mode].unit }}</strong>
        </li>
      </ul>
    </section>
    <section class="panel summary-panel">
      <h2>Ejercicios</h2>
      <ul class="detail-list">
        <li v-for="item in summary.exercises" :key="item.key">
          <div>
            <strong>{{ item.name }}</strong>
            <small>{{ item.sets.map(set => describeSet(set, item.mode)).join(' · ') }}</small>
            <small v-if="relativeFor(item)">Fuerza relativa: {{ number.format(relativeFor(item)) }} × peso corporal</small>
          </div>
          <span class="badge" :class="item.status">{{ statuses[item.status] }}</span>
        </li>
      </ul>
    </section>
    <form class="form panel summary-panel" @submit.prevent="submit">
      <label>Notas de la sesión <span class="muted">(opcional)</span>
        <textarea v-model="notes" rows="3" maxlength="2000" placeholder="Ej. Subir 2,5 kg en press banca" @input="saved = false"></textarea>
      </label>
      <div class="note-actions"><button class="button primary" :disabled="saving">Guardar notas</button>
        <span v-if="saved" class="note-saved" role="status"><Check :size="16" /> Notas guardadas</span></div>
    </form>
  </section>
</template>
