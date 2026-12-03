<script setup>
import { reactive } from 'vue'
import { habitIcons } from '../../data/seed.js'
import AppDialog from '../../components/AppDialog.vue'

const props = defineProps({ habit: Object })
const emit = defineEmits(['save', 'delete', 'close'])
const form = reactive({
  name: props.habit?.name ?? '', goal: props.habit?.goal ?? '', icon: props.habit?.icon ?? 'water',
})

function submit() {
  if (form.name.trim()) emit('save', { name: form.name.trim(), goal: form.goal.trim(), icon: form.icon })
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
      <div class="form-actions">
        <button v-if="habit" type="button" class="button danger" @click="emit('delete')">Eliminar</button>
        <button class="button primary" type="submit">Guardar hábito</button>
      </div>
    </form>
  </AppDialog>
</template>
