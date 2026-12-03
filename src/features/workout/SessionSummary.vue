<script setup>
import { computed, ref } from 'vue'
import { ArrowLeft, Check, Clock3, Dumbbell, Trophy } from 'lucide-vue-next'
import { clock, describeSet, modes, number, recordLabels, statuses } from '../../domain/workout.js'

const props = defineProps({ session: Object, summary: Object, saveNotes: Function, justFinished: Boolean })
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
      <div v-if="summary.exercises.some(item => item.mode === 'weight')" class="panel"><Dumbbell :size="20" />
        <strong>{{ number.format(summary.totals.weight) }} kg</strong><span>Volumen total</span></div>
      <div v-if="summary.exercises.some(item => item.mode === 'reps')" class="panel"><strong>{{ number.format(summary.totals.reps) }}</strong><span>Reps de calistenia</span></div>
      <div v-if="summary.exercises.some(item => item.mode === 'time')" class="panel"><strong>{{ number.format(summary.totals.time) }} s</strong><span>Tiempo registrado</span></div>
    </div>
    <div class="badges summary-counts">
      <span v-for="{ status, count } in counts" :key="status" class="badge" :class="status">{{ statuses[status] }} · {{ count }}</span>
    </div>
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
          <div><strong>{{ item.name }}</strong><small>{{ item.sets.map(set => describeSet(set, item.mode)).join(' · ') }}</small></div>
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
