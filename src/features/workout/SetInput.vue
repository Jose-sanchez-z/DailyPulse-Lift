<script setup>
import { ref, watch } from 'vue'
import { Minus, Plus } from 'lucide-vue-next'

const props = defineProps({ modelValue: Number, label: String, min: Number, max: Number, step: Number })
const emit = defineEmits(['update:modelValue'])
const input = ref(null)
const shown = ref(String(props.modelValue))
watch(() => props.modelValue, value => { shown.value = String(value) })

function enter() {
  const parsed = Number(shown.value.trim().replace(',', '.'))
  const valid = shown.value.trim() && Number.isFinite(parsed)
  const value = valid ? Math.min(props.max, Math.max(props.min,
    props.step === 1 ? Math.round(parsed) : Math.round(parsed * 100) / 100)) : props.modelValue
  shown.value = String(value)
  if (value !== props.modelValue) emit('update:modelValue', value)
}

function adjust(delta) {
  const value = Math.min(props.max, Math.max(props.min, Math.round((props.modelValue + delta) * 100) / 100))
  shown.value = String(value)
  if (value !== props.modelValue) emit('update:modelValue', value)
}
</script>

<template>
  <div class="stepper">
    <button class="step-button" :aria-label="'Reducir ' + label" @click="adjust(-step)"><Minus :size="14" /></button>
    <input ref="input" v-model="shown" :aria-label="label" :inputmode="step === 1 ? 'numeric' : 'decimal'" maxlength="10"
      @blur="enter" @keydown.enter.prevent="input.blur()">
    <button class="step-button" :aria-label="'Aumentar ' + label" @click="adjust(step)"><Plus :size="14" /></button>
  </div>
</template>
