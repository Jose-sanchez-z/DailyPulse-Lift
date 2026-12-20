<script setup>
import { computed, ref, watch } from 'vue'
import {
  Check, ChevronRight, Clock3, Ellipsis, Flag, List, ListChecks, LockKeyhole, Pencil,
  Plus, SkipForward, Timer, Trash2, Trophy, Wrench,
} from 'lucide-vue-next'
import {
  clock, describeSet, exerciseKey, exerciseStatus, modes, number, setTypes, suggestionText, usesLoad,
} from '../../domain/workout.js'
import AppDialog from '../../components/AppDialog.vue'
import FocusSet from './FocusSet.vue'

const props = defineProps({
  active: Object, elapsed: Number, live: Array, position: Object,
  index: Number, setIndex: Number, lastSet: Boolean, busy: Boolean,
  advice: Object, stagnation: Object, locked: Boolean, resting: Boolean,
})
const emit = defineEmits([
  'select', 'skip', 'complete', 'edit', 'correct', 'suggestion', 'add',
  'lock', 'tools', 'list', 'finish', 'discard',
])
const sheet = ref(null)
const exercise = computed(() => props.active.exercises[props.index])
const result = computed(() => props.live.find(item => item.key === exerciseKey(exercise.value)))
const volume = computed(() => props.live.reduce((sum, item) =>
  sum + (usesLoad(item.mode) ? item.stats.total : 0), 0))
const pending = computed(() => props.active.exercises.filter(item => exerciseStatus(item) !== 'completado'))

// Keep the editable set within reach even after many completed sets.
const body = ref()
watch([body, () => props.setIndex, () => props.resting], () => {
  if (props.resting) return
  body.value?.querySelector('.focus-current')?.scrollIntoView({ block: 'nearest' })
}, { flush: 'post' })

function select(item) {
  sheet.value = null
  emit('select', item)
}
</script>

<template>
  <section class="focus-page">
    <header class="focus-header">
      <div class="focus-row">
        <button class="focus-position" @click="sheet = 'exercises'" aria-haspopup="dialog">
          <template v-if="exercise">
            Ejercicio {{ index + 1 }} de {{ active.exercises.length }} ·
            <span v-if="setIndex >= 0">Serie {{ setIndex + 1 }} de {{ exercise.sets.length }}</span>
            <span v-else>Completado</span>
          </template>
          <template v-else>Resumen de sesión</template>
        </button>
        <span class="focus-clock" aria-label="Tiempo de sesión"><Clock3 :size="16" /> {{ clock(elapsed) }}</span>
        <button class="icon-button" aria-label="Menú de sesión" aria-haspopup="dialog" @click="sheet = 'menu'">
          <Ellipsis :size="24" />
        </button>
      </div>
      <div class="focus-progress">
        <div class="progress-track" role="progressbar" aria-label="Series completadas"
          :aria-valuenow="position.completedSets" :aria-valuemax="position.totalSets">
          <div class="progress-fill" :style="{ width: position.completedSets / position.totalSets * 100 + '%' }" />
        </div>
        {{ position.completedSets }}/{{ position.totalSets }}
      </div>
    </header>

    <article v-if="exercise" ref="body" :key="exercise.id" class="focus-body">
      <h1>{{ exercise.name }}</h1>
      <div class="badges">
        <span class="badge">{{ modes[exercise.mode].label }}</span>
        <span class="badge focus-muscle">{{ exercise.muscleGroup }}</span>
        <span v-if="result?.marks.some(mark => mark.improved)" class="badge above"><Trophy :size="14" /> Nuevo PR</span>
      </div>
      <p v-if="advice" class="advice-banner" :class="advice.type">{{ advice.message }}</p>
      <p v-if="stagnation" class="advice-banner down">3 sesiones sin progreso · {{ stagnation.label }}</p>
      <p class="previous"><strong>Última vez</strong>
        {{ exercise.previous.map(set => describeSet(set, exercise.mode)).join(' · ') || 'Sin series registradas' }}
      </p>
      <div v-if="exercise.suggestion && setIndex >= 0" class="focus-suggestion">
        <span>Sugerido · {{ suggestionText(exercise.suggestion, exercise.mode) }}</span>
        <button class="button ghost" @click="emit('suggestion')">Aplicar</button>
      </div>

      <div class="focus-sets">
        <template v-for="(set, i) in exercise.sets" :key="set.id">
          <button v-if="set.done" class="focus-done" :aria-label="'Corregir serie ' + (i + 1) + ', ' + describeSet(set, exercise.mode)"
            @click="emit('correct', i)">
            <Check :size="18" /> Serie {{ i + 1 }} · {{ describeSet(set, exercise.mode) }} <Pencil :size="15" />
          </button>
          <section v-else-if="i === setIndex" class="focus-current">
            <div class="focus-row">
              <h2>Serie {{ i + 1 }}</h2>
              <span v-if="set.type !== 'normal'" class="badge">{{ setTypes[set.type] }}</span>
              <small v-if="!lastSet"><Timer :size="15" /> {{ exercise.rest }} s</small>
            </div>
            <FocusSet :exercise="exercise" :index="i" @edit="(...args) => emit('edit', ...args)" />
          </section>
          <p v-else class="focus-future">Serie {{ i + 1 }} · {{ describeSet(set, exercise.mode) }}</p>
        </template>
      </div>
      <div class="focus-actions">
        <button class="button ghost" @click="emit('add')"><Plus :size="17" /> Añadir serie</button>
        <button v-if="setIndex >= 0" class="button ghost" @click="emit('skip')"><SkipForward :size="16" /> Saltar ejercicio</button>
      </div>
    </article>

    <article v-else class="focus-summary">
      <div class="focus-trophy"><Trophy :size="36" /></div>
      <h1>¡Entrenamiento completo!</h1>
      <dl>
        <div><dt>Series hechas</dt><dd>{{ position.completedSets }}</dd></div>
        <div><dt>Volumen total</dt><dd>{{ number.format(volume) }} kg</dd></div>
        <div><dt>Duración</dt><dd>{{ clock(elapsed) }}</dd></div>
        <div><dt>Récords (PR)</dt><dd>{{ active.alerts.length }}</dd></div>
      </dl>
      <h2 v-if="pending.length">Ejercicios pendientes</h2>
      <button v-for="item in pending" :key="item.id" class="focus-option" @click="select(item)">
        {{ item.name }} <ChevronRight :size="18" />
      </button>
      <p v-if="!live.length" class="advice-banner">Completa al menos una serie que no sea de calentamiento para guardar.</p>
      <button class="button button-outline" @click="sheet = 'exercises'"><ListChecks :size="18" /> Revisar ejercicios</button>
    </article>

    <footer class="focus-footer">
      <button v-if="!exercise" class="button primary" :disabled="!live.length" @click="emit('finish')"><Flag :size="20" /> Finalizar</button>
      <button v-else-if="setIndex === -1" class="button primary" @click="select(null)">Continuar <ChevronRight /></button>
      <button v-else class="button primary" :disabled="busy"
        :aria-label="'Completar serie ' + (setIndex + 1) + ' de ' + exercise.sets.length" @click="emit('complete')">
        <component :is="lastSet ? Flag : Check" :size="22" :stroke-width="2.5" />
        {{ lastSet ? 'Finalizar entrenamiento' : 'Completar serie' }}
      </button>
    </footer>

    <AppDialog v-if="sheet === 'menu'" class="focus-sheet" title="Sesión" @close="sheet = null">
      <button class="focus-option" @click="sheet = 'exercises'"><ListChecks /> Lista de ejercicios</button>
      <button class="focus-option" @click="sheet = null; emit('tools')"><Wrench /> Herramientas</button>
      <button class="focus-option" @click="emit('list')"><List /> Vista de lista</button>
      <button class="focus-option" role="switch" :aria-checked="locked" @click="emit('lock')">
        <LockKeyhole /> Bloquear descanso <span class="focus-switch" />
      </button>
      <button class="focus-option danger" @click="sheet = null; emit('discard')"><Trash2 /> Descartar sesión</button>
    </AppDialog>
    <AppDialog v-if="sheet === 'exercises'" class="focus-sheet" title="Ejercicios" @close="sheet = null">
      <button v-for="(item, i) in active.exercises" :key="item.id" class="focus-option"
        :aria-current="i === index ? 'step' : undefined" @click="select(item)">
        <span>{{ i + 1 }}</span>
        <span>{{ item.name }}<small>{{ exerciseStatus(item) }} · {{ item.sets.filter(set => set.done).length }}/{{ item.sets.length }} series</small></span>
        <ChevronRight :size="18" />
      </button>
    </AppDialog>
  </section>
</template>
