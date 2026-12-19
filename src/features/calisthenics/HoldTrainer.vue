<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { Check, Play, RotateCcw, Square, Timer } from 'lucide-vue-next'
import AppDialog from '../../components/AppDialog.vue'
import { skillDefinition } from '../../domain/calisthenics.js'
import { feedback } from '../../platform/feedback.js'

const props = defineProps({ skill: Object, recordHolds: Function, levelUp: Function })
const emit = defineEmits(['close', 'saved'])
const definition = computed(() => skillDefinition(props.skill.id))
const goal = computed(() => definition.value?.goalSeconds ?? 15)
const levelName = computed(() => definition.value?.levels[props.skill.level] ?? '')
const running = ref(false)
const elapsed = ref(0)
const holds = ref([])
const outcome = ref(null)
const saving = ref(false)
let startTime = 0
let interval = null

const achieved = computed(() => holds.value.filter(seconds => seconds >= goal.value).length)
const canSave = computed(() => holds.value.length > 0 && !saving.value)

function tick() {
  elapsed.value = (Date.now() - startTime) / 1000
}

function start() {
  if (running.value) return
  elapsed.value = 0
  startTime = Date.now()
  running.value = true
  interval = setInterval(tick, 100)
}

function stop() {
  if (!running.value) return
  clearInterval(interval)
  interval = null
  running.value = false
  const seconds = Math.max(1, Math.floor(elapsed.value))
  holds.value = [...holds.value, seconds]
  elapsed.value = seconds
  feedback('set')
}

function removeHold(index) {
  holds.value = holds.value.filter((_, i) => i !== index)
}

async function save() {
  if (!canSave.value) return
  saving.value = true
  const result = await props.recordHolds(props.skill.id, holds.value)
  saving.value = false
  if (!result) return
  outcome.value = result
  holds.value = []
}

async function upgrade() {
  if (!outcome.value?.levelUp) return
  saving.value = true
  await props.levelUp(props.skill.id)
  saving.value = false
  emit('saved')
  emit('close')
}

onUnmounted(() => { if (interval) clearInterval(interval) })
</script>

<template>
  <AppDialog :title="'Entrenar sostén · ' + definition.name" @close="emit('close')">
    <div class="hold-trainer">
      <p class="muted">Nivel actual: <strong>{{ levelName }}</strong>. Meta para subir: {{ 3 }} × {{ goal }} s.</p>

      <div v-if="outcome" class="notice">
        <template v-if="outcome.levelUp">¡Meta completada! Ya puedes subir al siguiente nivel.</template>
        <template v-else>Series registradas.</template>
      </div>
      <div v-if="outcome" class="form-actions">
        <button v-if="outcome.levelUp" class="button primary" @click="upgrade">Subir de nivel</button>
        <button v-if="!outcome.levelUp" class="button button-outline" @click="outcome = null">Más series</button>
        <button class="button button-outline" @click="emit('close')">Cerrar</button>
      </div>

      <template v-else>
        <div class="timer-box">
          <span class="eyebrow"><Timer :size="15" /> Sostén {{ running ? 'en curso' : 'en espera' }}</span>
          <strong class="timer-display">{{ Math.floor(running ? elapsed : (holds.at(-1) ?? 0)) }} s</strong>
          <span class="muted">{{ achieved }} de {{ holds.length }} series alcanzaron {{ goal }} s</span>
        </div>
        <div class="form-actions">
          <button v-if="!running" class="button primary" @click="start"><Play :size="16" /> Iniciar serie</button>
          <button v-else class="button button-outline" @click="stop"><Square :size="15" /> Terminar serie</button>
          <button v-if="holds.length && !running" class="button ghost" @click="holds = []"><RotateCcw :size="15" /> Reiniciar</button>
        </div>

        <ol v-if="holds.length" class="hold-list">
          <li v-for="(seconds, index) in holds" :key="index">
            <span><Check v-if="seconds >= goal" :size="15" /> Serie {{ index + 1 }}</span>
            <strong>{{ seconds }} s</strong>
            <button class="icon-button" aria-label="Quitar serie" @click="removeHold(index)">×</button>
          </li>
        </ol>

        <div class="form-actions">
          <button class="button primary" :disabled="!canSave" @click="save">Guardar series</button>
        </div>
      </template>
    </div>
  </AppDialog>
</template>
