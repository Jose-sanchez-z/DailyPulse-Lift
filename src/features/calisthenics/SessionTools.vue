<script setup>
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { Check, Play, RotateCcw, Square, Timer } from 'lucide-vue-next'
import AppDialog from '../../components/AppDialog.vue'
import { formatSeconds, ladder, pyramid, tabataPhases, tempoPhases } from '../../domain/tools.js'
import { feedback } from '../../platform/feedback.js'
import { beep } from '../../platform/sound.js'

const emit = defineEmits(['close'])
const tool = ref('emom')
const tools = [
  { id: 'emom', name: 'EMOM' },
  { id: 'amrap', name: 'AMRAP' },
  { id: 'tabata', name: 'Tabata' },
  { id: 'tempo', name: 'Tempo' },
  { id: 'pyramid', name: 'Pirámide' },
]
const config = reactive({
  emomMinutes: 10,
  amrapMinutes: 8,
  tabataRounds: 8, tabataWork: 20, tabataRest: 10,
  eccentric: 3, pause: 1, concentric: 1,
})
const running = ref(false)
const elapsed = ref(0)
const rounds = ref(0)
const sequenceType = ref('pyramid')
const peak = ref(4)
const doneSteps = ref([])
let startTime = 0
let interval = null
let lastSignal = ''

const sequence = computed(() => sequenceType.value === 'pyramid' ? pyramid(peak.value) : ladder(peak.value))
const phases = computed(() => {
  if (tool.value === 'tabata') return tabataPhases(config.tabataRounds, config.tabataWork, config.tabataRest)
  if (tool.value === 'tempo') return tempoPhases(config.eccentric, config.pause, config.concentric)
  return []
})

function alertSignal(frequency = 880, duration = 0.12) {
  beep(frequency, duration)
  feedback('rest')
}

function clearTimer() {
  if (interval) clearInterval(interval)
  interval = null
}

function stop() {
  clearTimer()
  running.value = false
  elapsed.value = 0
  lastSignal = ''
}

function start() {
  clearTimer()
  elapsed.value = 0
  lastSignal = ''
  startTime = Date.now()
  running.value = true
  alertSignal(660, 0.08)
  interval = setInterval(tick, 100)
  tick()
}

function finish(frequency = 520, duration = 0.35) {
  clearTimer()
  running.value = false
  alertSignal(frequency, duration)
  if (tool.value === 'emom') elapsed.value = config.emomMinutes * 60
  if (tool.value === 'amrap') elapsed.value = config.amrapMinutes * 60
  if (tool.value === 'tabata') elapsed.value = phases.value.reduce((sum, phase) => sum + phase.seconds, 0)
}

function tick() {
  if (!running.value) return
  const seconds = (Date.now() - startTime) / 1000
  elapsed.value = seconds
  if (tool.value === 'emom') {
    const total = Math.max(1, Number(config.emomMinutes) || 1) * 60
    if (seconds >= total) return finish()
    const minute = Math.floor(seconds / 60)
    if (minute !== lastSignal) {
      lastSignal = minute
      if (minute > 0) alertSignal()
    }
    return
  }
  if (tool.value === 'amrap') {
    const total = Math.max(1, Number(config.amrapMinutes) || 1) * 60
    if (seconds >= total) finish(520, 0.3)
    return
  }
  if (tool.value === 'tabata' || tool.value === 'tempo') {
    if (tool.value === 'tabata') {
      const total = phases.value.reduce((sum, phase) => sum + phase.seconds, 0)
      if (seconds >= total) return finish(520, 0.3)
    }
    const current = currentPhase(seconds)
    if (current && current.key !== lastSignal) {
      if (lastSignal !== '') alertSignal(current.frequency ?? 880)
      lastSignal = current.key
    }
  }
}

function currentPhase(seconds) {
  if (tool.value === 'tabata') {
    let cursor = 0
    for (let index = 0; index < phases.value.length; index++) {
      const phase = phases.value[index]
      if (seconds < cursor + phase.seconds) {
        return {
          key: 'tabata-' + index, index, name: `${phase.name} · ronda ${phase.round}`, frequency: 880,
          remaining: cursor + phase.seconds - seconds, total: phase.seconds,
        }
      }
      cursor += phase.seconds
    }
    return null
  }
  if (tool.value === 'tempo') {
    const list = phases.value
    if (!list.length) return { key: 'tempo-none', index: 0, name: 'Sin fases', remaining: 0, total: 1, rep: 1, frequency: 880 }
    const cycle = list.reduce((sum, phase) => sum + phase.seconds, 0)
    const rep = Math.floor(seconds / cycle) + 1
    let within = seconds % cycle
    for (let index = 0; index < list.length; index++) {
      const phase = list[index]
      if (within < phase.seconds) {
        return {
          key: `tempo-${rep}-${index}`, index, name: `${phase.name} · rep ${rep}`, frequency: 880,
          remaining: phase.seconds - within, total: phase.seconds, rep,
        }
      }
      within -= phase.seconds
    }
  }
  return null
}

const status = computed(() => {
  const seconds = elapsed.value
  if (tool.value === 'emom') {
    const minutes = Math.max(1, Number(config.emomMinutes) || 1)
    const total = minutes * 60
    const minute = Math.min(minutes, Math.floor(seconds / 60) + 1)
    return {
      headline: formatSeconds(Math.max(0, total - seconds)),
      label: `Minuto ${minute} de ${minutes}`,
      sub: `Siguiente aviso en ${Math.max(0, Math.ceil(60 - (seconds % 60)))} s`,
    }
  }
  if (tool.value === 'amrap') {
    const total = Math.max(1, Number(config.amrapMinutes) || 1) * 60
    return {
      headline: formatSeconds(Math.max(0, total - seconds)),
      label: 'Tiempo restante',
      sub: `${rounds.value} rondas completadas`,
    }
  }
  const phase = currentPhase(seconds)
  if (!phase) {
    const total = phases.value.reduce((sum, item) => sum + item.seconds, 0)
    return { headline: formatSeconds(Math.max(0, total - seconds)), label: 'Listo', sub: 'Pulsa iniciar' }
  }
  return {
    headline: formatSeconds(Math.max(0, Math.ceil(phase.remaining))),
    label: phase.name,
    sub: `Fase ${phase.index + 1} de ${phases.value.length}`,
  }
})

const currentPhaseKey = computed(() => (tool.value === 'tabata' || tool.value === 'tempo') && running.value
  ? currentPhase(elapsed.value)?.key : null)

function choose(next) {
  tool.value = next
  rounds.value = 0
}

function toggleStep(index) {
  if (doneSteps.value.includes(index)) doneSteps.value = doneSteps.value.filter(item => item !== index)
  else doneSteps.value = [...doneSteps.value, index]
}

watch(tool, () => {
  stop()
  doneSteps.value = []
})
watch([() => config.eccentric, () => config.pause, () => config.concentric, () => config.tabataRounds,
  () => config.tabataWork, () => config.tabataRest], () => { if (running.value) stop() })
onUnmounted(clearTimer)
</script>

<template>
  <AppDialog title="Herramientas de sesión" @close="emit('close')">
    <div class="tool-tabs" role="tablist">
      <button v-for="item in tools" :key="item.id" class="button button-outline" :class="{ active: tool === item.id }"
        role="tab" :aria-selected="tool === item.id" @click="choose(item.id)">{{ item.name }}</button>
    </div>

    <div v-if="tool === 'pyramid'" class="tool-section">
      <div class="form-grid two-columns">
        <label>Tipo<select v-model="sequenceType">
          <option value="pyramid">Pirámide (sube y baja)</option>
          <option value="ladder">Escalera (solo sube)</option>
        </select></label>
        <label>Repeticiones máximas<input v-model.number="peak" type="number" min="1" max="30" inputmode="numeric"></label>
      </div>
      <div class="pyramid-steps">
        <button v-for="(reps, index) in sequence" :key="index" class="pyramid-step"
          :class="{ done: doneSteps.includes(index) }" @click="toggleStep(index)">
          <Check v-if="doneSteps.includes(index)" :size="14" />
          {{ reps }}
        </button>
      </div>
      <p class="muted">Completa cada escalón en orden. Total: {{ sequence.reduce((a, b) => a + b, 0) }} reps.</p>
      <button class="button button-outline" @click="doneSteps = []"><RotateCcw :size="15" /> Reiniciar marcas</button>
    </div>

    <div v-else class="tool-section">
      <div v-if="tool === 'emom'" class="form-grid two-columns">
        <label>Minutos<input v-model.number="config.emomMinutes" type="number" min="1" max="60" inputmode="numeric"></label>
      </div>
      <div v-else-if="tool === 'amrap'" class="form-grid two-columns">
        <label>Minutos<input v-model.number="config.amrapMinutes" type="number" min="1" max="60" inputmode="numeric"></label>
      </div>
      <div v-else-if="tool === 'tabata'" class="form-grid">
        <label>Rondas<input v-model.number="config.tabataRounds" type="number" min="1" max="30" inputmode="numeric"></label>
        <label>Trabajo (s)<input v-model.number="config.tabataWork" type="number" min="1" max="300" inputmode="numeric"></label>
        <label>Descanso (s)<input v-model.number="config.tabataRest" type="number" min="1" max="300" inputmode="numeric"></label>
      </div>
      <div v-else-if="tool === 'tempo'" class="form-grid">
        <label>Bajada (s)<input v-model.number="config.eccentric" type="number" min="0" max="30" inputmode="numeric"></label>
        <label>Pausa (s)<input v-model.number="config.pause" type="number" min="0" max="30" inputmode="numeric"></label>
        <label>Subida (s)<input v-model.number="config.concentric" type="number" min="0" max="30" inputmode="numeric"></label>
      </div>

      <div class="timer-box">
        <span class="eyebrow"><Timer :size="15" /> {{ status.label }}</span>
        <strong class="timer-display">{{ status.headline }}</strong>
        <span class="muted">{{ status.sub }}</span>
      </div>

      <div v-if="tool === 'tabata' || tool === 'tempo'" class="phase-list">
        <span v-for="(phase, index) in phases" :key="index" class="phase-chip"
          :class="{ active: currentPhaseKey === (tool === 'tabata' ? 'tabata-' + index : currentPhaseKey?.endsWith('-' + index)) }">
          {{ phase.name }}<template v-if="phase.round"> · R{{ phase.round }}</template> · {{ phase.seconds }}s
        </span>
      </div>

      <div class="form-actions">
        <button v-if="tool === 'amrap'" class="button button-outline" @click="rounds++">+1 ronda</button>
        <button v-if="tool === 'amrap'" class="button button-outline" @click="rounds = 0"><RotateCcw :size="15" /></button>
        <button v-if="!running" class="button primary" @click="start"><Play :size="16" /> Iniciar</button>
        <button v-else class="button button-outline" @click="stop"><Square :size="15" /> Detener</button>
      </div>
    </div>
  </AppDialog>
</template>
