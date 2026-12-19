<script setup>
import { computed, reactive, ref } from 'vue'
import { Activity, Check, Plus, Target, Timer, Trophy, Wrench } from 'lucide-vue-next'
import LineChart from '../../components/LineChart.vue'
import { dateKey } from '../../domain/calendar.js'
import {
  chainList, skillDefinitions, skillProgress, skillSuggestion,
} from '../../domain/calisthenics.js'
import { modes } from '../../domain/workout.js'
import HoldTrainer from './HoldTrainer.vue'
import SessionTools from './SessionTools.vue'

const props = defineProps({
  skills: { type: Array, default: () => [] },
  maxReps: { type: Array, default: () => [] },
  sessions: { type: Array, default: () => [] },
  recordHolds: Function, levelUp: Function, setLevel: Function, addMaxReps: Function,
})
const holdSkill = ref(null)
const showTools = ref(false)
const selectedMaxName = ref('')
const maxForm = reactive({ name: '', reps: 8 })
const maxMessage = ref('')

const recordFor = skillId => props.skills.find(skill => skill.id === skillId) ??
  { id: skillId, level: 0, best: [], history: [] }
const progressFor = skill => skillProgress(recordFor(skill.id))
const suggestionFor = skill => skillSuggestion(recordFor(skill.id))
const maxRepNames = computed(() => [...new Set(props.maxReps.map(entry => entry.name))].sort((a, b) => a.localeCompare(b, 'es')))
const activeMaxName = computed(() => selectedMaxName.value || maxRepNames.value[0] || '')
const maxSeries = computed(() => props.maxReps
  .filter(entry => entry.name === activeMaxName.value)
  .slice().sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)))
const maxChart = computed(() => maxSeries.value.map(entry => ({
  label: new Date(`${entry.date}T12:00:00`).toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }),
  value: entry.reps,
})))
const maxBest = computed(() => maxSeries.value.reduce((best, entry) => Math.max(best, entry.reps), 0))

async function submitMaxReps() {
  const name = maxForm.name.trim()
  const reps = Number(maxForm.reps)
  if (!name || !Number.isInteger(reps) || reps < 1) return
  maxMessage.value = ''
  if (await props.addMaxReps({ name, reps, date: dateKey() })) {
    selectedMaxName.value = name
    maxMessage.value = `Registro guardado: ${reps} reps en ${name}.`
    maxForm.name = ''
  }
}

function openHold(skill) {
  holdSkill.value = recordFor(skill.id)
}
</script>

<template>
  <section>
    <div class="page-heading">
      <div class="eyebrow"><Activity :size="15" /> Calistenia</div>
      <h1>Progresiones y skills</h1>
      <p>Domina cada variante, entrena tus habilidades y usa las herramientas de sesión.</p>
    </div>

    <section class="panel progress-card">
      <h2><Target :size="21" /> Biblioteca de progresiones</h2>
      <p class="muted">Cada cadena avanza por niveles. Las plantillas de calistenia están en la pestaña Rutinas.</p>
      <div class="chain-list">
        <article v-for="chain in chainList" :key="chain.id" class="chain-card">
          <header>
            <h3>{{ chain.name }}</h3>
            <small>Objetivo por defecto: {{ chain.target }} {{ chain.levels[0].mode === 'time' ? 's' : 'reps' }}</small>
          </header>
          <ol class="chain-levels">
            <li v-for="(variant, index) in chain.levels" :key="index">
              <span class="level-number">{{ index + 1 }}</span>
              <div>
                <strong>{{ variant.name }}</strong>
                <small>{{ modes[variant.mode ?? 'reps'].label }} · {{ variant.muscleGroup }} · {{ variant.target ?? chain.target }} {{ (variant.mode ?? 'reps') === 'time' ? 's' : 'reps' }}</small>
              </div>
            </li>
          </ol>
        </article>
      </div>
    </section>

    <section class="panel progress-card skills-panel">
      <h2><Trophy :size="21" /> Skills y habilidades</h2>
      <div class="skills-grid">
        <article v-for="skill in skillDefinitions" :key="skill.id" class="skill-card">
          <template v-for="record in [recordFor(skill.id)]" :key="record.id">
            <header>
              <h3>{{ skill.name }}</h3>
              <span class="badge">{{ record.level + 1 }}/{{ skill.levels.length }}</span>
            </header>
            <p class="skill-level">{{ skill.levels[record.level] }}</p>
            <span class="progress-track" aria-hidden="true">
              <span class="progress-fill" :style="{ width: progressFor(skill).percent + '%' }"></span>
            </span>
            <small>Mejor sostén: {{ progressFor(skill).best }} s · Meta {{ progressFor(skill).goal }} s</small>
            <small v-if="skill.levels[record.level + 1]">Siguiente: {{ skill.levels[record.level + 1] }}</small>
            <p v-if="suggestionFor(skill)" class="notice">{{ suggestionFor(skill) }}</p>
            <div class="skill-actions">
              <button class="button button-outline" @click="openHold(skill)"><Timer :size="15" /> Entrenar sostén</button>
              <select class="mini-select" :value="record.level" aria-label="Nivel de la skill"
                @change="props.setLevel(skill.id, Number($event.target.value))">
                <option v-for="(name, index) in skill.levels" :key="index" :value="index">{{ index + 1 }}. {{ name }}</option>
              </select>
              <button v-if="record.level + 1 < skill.levels.length" class="button button-outline"
                @click="props.levelUp(skill.id)"><Check :size="15" /> Subir</button>
            </div>
          </template>
        </article>
      </div>
    </section>

    <div class="tools-columns">
      <section class="panel progress-card">
        <h2><Plus :size="21" /> Test de repeticiones máximas</h2>
        <form class="form max-form" @submit.prevent="submitMaxReps">
          <div class="form-grid two-columns">
            <label>Ejercicio
              <input v-model="maxForm.name" list="calisthenics-exercises" maxlength="120" placeholder="Ej. Dominadas" required>
              <datalist id="calisthenics-exercises">
                <option v-for="entry in chainList.flatMap(chain => chain.levels)" :key="entry.name" :value="entry.name"></option>
              </datalist>
            </label>
            <label>Repeticiones<input v-model.number="maxForm.reps" type="number" min="1" max="9999" inputmode="numeric" required></label>
          </div>
          <button class="button primary" :disabled="!maxForm.name.trim()"><Plus :size="16" /> Guardar test</button>
        </form>
        <p v-if="maxMessage" class="notice" role="status">{{ maxMessage }}</p>
        <template v-if="maxRepNames.length">
          <label class="inline-label">Historial por ejercicio
            <select v-model="selectedMaxName" class="mini-select">
              <option v-for="name in maxRepNames" :key="name" :value="name">{{ name }}</option>
            </select>
          </label>
          <p class="muted">{{ activeMaxName }} · máximo histórico: <strong>{{ maxBest }} reps</strong></p>
          <LineChart :points="maxChart" unit="reps" empty-text="Sin tests para este ejercicio." />
          <ul class="detail-list">
            <li v-for="entry in maxSeries.slice().reverse()" :key="entry.id">
              <span>{{ entry.date }}</span><strong>{{ entry.reps }} reps</strong>
            </li>
          </ul>
        </template>
        <p v-else class="empty">Registra tu primer test de repeticiones máximas.</p>
      </section>

      <section class="panel progress-card">
        <h2><Wrench :size="21" /> Herramientas de sesión</h2>
        <p class="muted">Temporizadores EMOM, AMRAP, Tabata y tempo, además de pirámides y escaleras de repeticiones.</p>
        <button class="button primary" @click="showTools = true"><Timer :size="16" /> Abrir herramientas</button>
        <ul class="tool-hints">
          <li><strong>EMOM</strong><small>Aviso al inicio de cada minuto.</small></li>
          <li><strong>AMRAP</strong><small>Cuenta atrás con contador de rondas.</small></li>
          <li><strong>Tabata</strong><small>Rondas de trabajo y descanso con avisos.</small></li>
          <li><strong>Tempo</strong><small>Bajada, pausa y subida con guía por fases.</small></li>
          <li><strong>Pirámides</strong><small>Secuencias como 1-2-3-4-3-2-1.</small></li>
        </ul>
      </section>
    </div>

    <HoldTrainer v-if="holdSkill" :skill="holdSkill" :record-holds="recordHolds" :level-up="levelUp"
      @close="holdSkill = null" @saved="holdSkill = null" />
    <SessionTools v-if="showTools" @close="showTools = false" />
  </section>
</template>
