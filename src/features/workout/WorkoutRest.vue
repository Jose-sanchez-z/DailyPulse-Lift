<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { Check, Pencil, Timer } from 'lucide-vue-next'
import { clock } from '../../domain/workout.js'

const props = defineProps({
  remaining: Number, duration: Number, locked: Boolean, upcoming: String,
  completed: Boolean, canEdit: Boolean,
})
const emit = defineEmits(['rest', 'correct'])
const panel = ref()
const confirming = ref(false)
const duration = ref(Math.max(props.duration, props.remaining, 1))
watch(() => props.remaining, seconds => { duration.value = Math.max(duration.value, seconds) })
let reset

function skip() {
  if (!props.locked || confirming.value) return emit('rest', null)
  confirming.value = true
  reset = setTimeout(() => { confirming.value = false }, 3000)
}

onMounted(() => {
  if (props.locked) panel.value.showModal()
})
onUnmounted(() => clearTimeout(reset))
</script>

<template>
  <component :is="locked ? 'dialog' : 'aside'" ref="panel" class="focus-rest"
    aria-label="Descanso" @cancel.prevent>
    <div class="focus-rest-inner">
      <div class="focus-ring" :style="{ '--arc': remaining / duration * 360 + 'deg' }">
        <div>
          <span class="eyebrow"><Timer :size="16" /> Descanso</span>
          <strong role="timer">{{ clock(remaining) }}</strong>
        </div>
      </div>
      <div class="focus-next">
        <p v-if="completed"><Check :size="17" /> Ejercicio completado</p>
        <small>Siguiente</small>
        <strong>{{ upcoming }}</strong>
      </div>
      <div class="focus-adjust">
        <button class="button button-outline" aria-label="Restar 15 segundos" @click="emit('rest', -15)">−15 s</button>
        <button class="button button-outline" aria-label="Añadir 30 segundos" @click="emit('rest', 30)">+30 s</button>
      </div>
      <button v-if="canEdit" class="button ghost" @click="emit('correct')"><Pencil :size="16" /> Corregir última serie</button>
      <button class="button primary" @click="skip">{{ confirming ? 'Confirmar saltar descanso' : 'Saltar' }}</button>
    </div>
  </component>
</template>
