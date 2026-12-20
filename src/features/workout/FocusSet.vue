<script setup>
import { computed } from 'vue'
import { ChevronDown } from 'lucide-vue-next'
import { modes, setTypes, usesLoad } from '../../domain/workout.js'
import SetInput from './SetInput.vue'

const props = defineProps({ exercise: Object, index: Number })
const emit = defineEmits(['edit'])
const set = computed(() => props.exercise.sets[props.index])

function edit(field, value) {
  emit('edit', props.exercise.id, set.value.id, field, value)
}

function updateTut(input) {
  const value = input.value === '' ? null : Math.min(9999, Math.max(0, Math.round(input.valueAsNumber)))
  input.value = value ?? ''
  edit('tut', value)
}
</script>

<template>
  <div :key="set.id" class="focus-fields">
    <div v-if="usesLoad(exercise.mode)">
      <span>{{ exercise.mode === 'assisted' ? 'Asistencia' : exercise.mode === 'lastre' ? 'Lastre' : 'Peso' }} (kg)</span>
      <SetInput :model-value="set.weight" :label="'Peso de serie ' + (index + 1)"
        :min="0" :max="9999" :step="0.5" @update:model-value="edit('weight', $event)" />
    </div>
    <div>
      <span>{{ modes[exercise.mode].target }}</span>
      <SetInput :model-value="set.amount" :label="modes[exercise.mode].target + ' de serie ' + (index + 1)"
        :min="1" :max="99999" :step="1" @update:model-value="edit('amount', $event)" />
    </div>
    <details>
      <summary>Más opciones <ChevronDown :size="18" /></summary>
      <div class="focus-meta">
        <label>Tipo de serie
          <select :value="set.type" @change="edit('type', $event.target.value)">
            <option v-for="(label, key) in setTypes" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
        <label>RPE
          <select :value="set.rpe ?? ''" @change="edit('rpe', Number($event.target.value) || null)">
            <option value="">—</option>
            <option v-for="n in 10" :key="n" :value="n">{{ n }}</option>
          </select>
        </label>
        <label>TUT (s)
          <input type="number" inputmode="numeric" min="0" max="9999" placeholder="—"
            :value="set.tut ?? ''" @change="updateTut($event.target)">
        </label>
      </div>
    </details>
  </div>
</template>
