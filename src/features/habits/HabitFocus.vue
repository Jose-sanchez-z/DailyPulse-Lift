<script setup>
import { ref, computed, watch, onUnmounted } from 'vue'
import AppDialog from '../../components/AppDialog.vue'
import { sound } from '../../platform/habitAudio.js'
import { elapsed, timeFactor } from '../../domain/habitFocus.js'
import { ruleAt } from '../../domain/habitSchedule.js'

const props = defineProps({ habit: Object, day: String, act: Function })
const emit = defineEmits(['close'])
const rule = ruleAt(props.habit, props.day)
const factor = timeFactor(rule.unit)
const countdown = ref(true)
const minutes = ref(25)
const add = ref(false)
const mode = ref('silent')
const started = ref(null)
const saved = ref(0)
const now = ref(Date.now())
const busy = ref(false)
const limit = computed(() => countdown.value ? minutes.value * 60 : 0)
const seconds = computed(() => elapsed(started.value, saved.value, now.value, limit.value))
const display = computed(() => {
  const n = countdown.value ? Math.ceil(limit.value - seconds.value) : Math.floor(seconds.value)
  return [Math.floor(n / 60), n % 60].map(v => String(v).padStart(2, '0')).join(':')
})
function pause() {
  now.value = Date.now()
  saved.value = seconds.value
  started.value = null
  sound('silent')
}
function play() {
  now.value = started.value = Date.now()
  sound(mode.value)
}
async function finish() {
  if (busy.value) return
  pause()
  busy.value = true
  if (await props.act(props.habit.id, props.day, 'focus', {
    seconds: saved.value, add: add.value, amount: saved.value / (factor || 1),
  })) emit('close')
  busy.value = false
}
const timer = setInterval(() => {
  if (started.value === null) return
  now.value = Date.now()
  if (limit.value && seconds.value >= limit.value) finish()
}, 200)
watch(mode, value => { if (started.value !== null) sound(value) })
function visibility() {
  if (started.value !== null) sound(document.hidden ? 'silent' : mode.value)
}
document.addEventListener('visibilitychange', visibility)
onUnmounted(() => {
  clearInterval(timer)
  sound('silent')
  document.removeEventListener('visibilitychange', visibility)
})
</script>

<template>
  <AppDialog :title="habit.name" @close="emit('close')">
    <div class="form">
      <small>Enfoque · {{ day }}</small>
      <div class="hb-pair">
        <label>Modo<select v-model="countdown" :disabled="seconds > 0 || started !== null">
          <option :value="true">Cuenta regresiva</option><option :value="false">Cronómetro</option>
        </select></label>
        <label v-if="countdown">Minutos<input v-model.number="minutes" type="number" min="1" max="1440" :disabled="seconds > 0 || started !== null"></label>
      </div>
      <strong class="hb-clock">{{ display }}</strong>
      <label>Ambiente<select v-model="mode"><option value="silent">Silencio</option><option value="white">Ruido blanco</option><option value="brown">Ruido marrón</option></select></label>
      <label v-if="!rule.dailyTarget || factor" class="day-toggle">
        <input v-model="add" type="checkbox">{{ rule.dailyTarget ? 'Sumar tiempo a la meta' : 'Marcar hecho' }} al terminar
      </label>
      <small v-else>El tiempo se guarda aparte de la meta en {{ rule.unit || 'unidades' }}.</small>
      <div class="hb-pair">
        <button v-if="started !== null" class="button primary" @click="pause">Pausar</button>
        <button v-else class="button primary" :disabled="busy || countdown && !(minutes >= 1 && minutes <= 1440)" @click="play">{{ saved ? 'Reanudar' : 'Iniciar' }}</button>
        <button class="button button-outline" :disabled="!seconds || busy" @click="finish">Terminar</button>
      </div>
      <small>Al cerrar sin terminar se descarta el tiempo.</small>
    </div>
  </AppDialog>
</template>
