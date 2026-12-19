<script setup>
import { reactive, ref } from 'vue'
import { habitIcons } from '../../data/seed.js'
import AppDialog from '../../components/AppDialog.vue'

const props = defineProps({ habit: Object })
const emit = defineEmits(['save', 'delete', 'close'])
const form = reactive({
  name: props.habit?.name ?? '',
  goal: props.habit?.goal ?? '',
  icon: props.habit?.icon ?? 'water',
  weeklyTarget: props.habit?.weeklyTarget ?? 0,
  dailyTarget: props.habit?.dailyTarget ?? 0,
  unit: props.habit?.unit ?? '',
  step: props.habit?.step ?? 1,
})
const hasQuantity = ref((props.habit?.dailyTarget ?? 0) > 0)

function submit() {
  if (!form.name.trim()) return
  const quantity = hasQuantity.value && Number(form.dailyTarget) > 0
  emit('save', {
    name: form.name.trim(),
    goal: form.goal.trim(),
    icon: form.icon,
    weeklyTarget: Math.min(7, Math.max(0, Math.round(Number(form.weeklyTarget) || 0))),
    dailyTarget: quantity ? Math.max(0.01, Number(form.dailyTarget) || 1) : 0,
    unit: quantity ? form.unit.trim().slice(0, 20) : '',
    step: quantity ? Math.max(0.01, Number(form.step) || 1) : 1,
  })
}
</script>

<template>
  <AppDialog :title="habit ? 'Editar hábito' : 'Nuevo hábito'" @close="emit('close')">
    <form class="form" @submit.prevent="submit">
      <label>Nombre<input v-model="form.name" required maxlength="120" placeholder="Ej. Leer todos los días"></label>
      <label>Ícono<select v-model="form.icon">
        <option v-for="(label, icon) in habitIcons" :key="icon" :value="icon">{{ label }}</option>
      </select></label>
      <label>Meta <span class="muted">(opcional)</span><input v-model="form.goal" maxlength="120" placeholder="Ej. 10 páginas"></label>
      <div class="form-grid two-columns">
        <label>Frecuencia
          <select v-model.number="form.weeklyTarget">
            <option :value="0">Todos los días</option>
            <option v-for="count in 7" :key="count" :value="count">{{ count }} {{ count === 1 ? 'vez' : 'veces' }} por semana</option>
          </select>
        </label>
        <label class="day-toggle quantity-toggle">
          <input v-model="hasQuantity" type="checkbox"> Llevar cantidad diaria
        </label>
      </div>
      <div v-if="hasQuantity" class="form-grid">
        <label>Cantidad objetivo<input v-model.number="form.dailyTarget" type="number" inputmode="decimal" required min="0.01" step="0.01"></label>
        <label>Unidad<input v-model="form.unit" maxlength="20" placeholder="litros, min…"></label>
        <label>Incremento<input v-model.number="form.step" type="number" inputmode="decimal" required min="0.01" step="0.01"></label>
      </div>
      <div class="form-actions">
        <button v-if="habit" type="button" class="button danger" @click="emit('delete')">Eliminar</button>
        <button class="button primary" type="submit">Guardar hábito</button>
      </div>
    </form>
  </AppDialog>
</template>
