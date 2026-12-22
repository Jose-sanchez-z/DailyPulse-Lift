<script setup>
import { reactive, ref } from 'vue'
import { habitIcons } from '../../data/seed.js'
import { categories, templates } from '../../data/habitCatalog.js'
import { periods } from '../../domain/habitSchedule.js'
import { android, allowReminder } from '../../platform/habitNotifications.js'
import AppDialog from '../../components/AppDialog.vue'

const props = defineProps({ habit: Object, day: String })
const emit = defineEmits(['save', 'delete', 'close'])
const h = props.habit
const form = reactive({
  name: h?.name ?? '', goal: h?.goal ?? '', icon: h?.icon ?? 'water',
  period: h?.period ?? periods[0], color: h?.color ?? '#c9f179',
  reminder: h?.reminder ?? '', once: h?.once || props.day,
  weekdays: [...(h?.weekdays ?? [])], weeklyTarget: h?.weeklyTarget || 3,
  dailyTarget: h?.dailyTarget || 1, step: h?.step || 1, unit: h?.unit || '',
})
const frequency = ref(h?.once ? 'once' : h?.weeklyTarget ? 'weekly' : h?.weekdays.length ? 'days' : 'daily')
const quantity = ref(!!h?.dailyTarget)
const exploring = ref(false)
const warning = ref('')
const asking = ref(false)

function choose(t) {
  const { name, icon, dailyTarget, step, unit, period } = t
  Object.assign(form, { name, icon, dailyTarget: dailyTarget || 1, step, unit, period })
  frequency.value = 'daily'
  quantity.value = !!dailyTarget
  exploring.value = false
}

async function enable(event) {
  warning.value = ''
  if (!event.target.checked) { form.reminder = ''; return }
  asking.value = true
  try {
    if (await allowReminder()) form.reminder = '09:00'
    else warning.value = 'Activa el permiso de notificaciones en Ajustes de Android.'
  } catch { warning.value = 'No se pudo activar el recordatorio.' }
  event.target.checked = !!form.reminder
  asking.value = false
}

function submit() {
  if (!form.name.trim()) return
  if (frequency.value === 'days' && !form.weekdays.length) {
    warning.value = 'Selecciona al menos un día.'
    return
  }
  emit('save', {
    ...form, name: form.name.trim(), goal: form.goal.trim(),
    weekdays: frequency.value === 'days' ? [...form.weekdays] : [],
    once: frequency.value === 'once' ? form.once : '',
    weeklyTarget: frequency.value === 'weekly' ? form.weeklyTarget : 0,
    dailyTarget: quantity.value ? form.dailyTarget : 0, step: quantity.value ? form.step : 1,
    unit: quantity.value ? form.unit.trim() : '',
  })
}
</script>

<template>
  <AppDialog :title="exploring ? 'Plantillas' : habit ? 'Editar hábito' : 'Nuevo hábito'" @close="emit('close')">
    <div v-if="exploring" class="stack">
      <button class="button button-outline" @click="exploring = false">Volver al editor</button>
      <section v-for="(category, i) in categories" :key="category">
        <h3>{{ category }}</h3>
        <div class="hb-actions">
          <button v-for="t in templates.filter(item => item.category === i)" :key="t.name" @click="choose(t)">{{ t.name }}</button>
        </div>
      </section>
    </div>
    <form v-else class="form" @submit.prevent="submit">
      <button v-if="!habit" type="button" class="button button-outline" @click="exploring = true">Explorar plantillas</button>
      <label>Nombre<input v-model="form.name" required maxlength="120" placeholder="Ej. Leer"></label>
      <label>Motivación opcional<input v-model="form.goal" maxlength="120" placeholder="¿Por qué quieres hacerlo?"></label>
      <div class="hb-pair">
        <label>Ícono<select v-model="form.icon"><option v-for="(label, icon) in habitIcons" :key="icon" :value="icon">{{ label }}</option></select></label>
        <label>Color<input v-model="form.color" type="color"></label>
        <label>Momento<select v-model="form.period"><option v-for="p in periods" :key="p">{{ p }}</option></select></label>
        <label>Meta<select v-model="quantity"><option :value="false">Simple</option><option :value="true">Cuantificable</option></select></label>
      </div>
      <div v-if="quantity" class="form-grid">
        <label>Objetivo<input v-model.number="form.dailyTarget" type="number" min=".01" max="99999" step=".01" required></label>
        <label>Unidad<input v-model="form.unit" maxlength="20" placeholder="min, vasos"></label>
        <label>Incremento<input v-model.number="form.step" type="number" min=".01" max="99999" step=".01" required></label>
      </div>
      <label>Frecuencia<select v-model="frequency" :disabled="!!habit?.challenge">
        <option value="daily">Todos los días</option><option value="days">Días específicos</option>
        <option value="weekly">X veces por semana</option><option value="once">Tarea puntual</option>
      </select></label>
      <div v-if="frequency === 'days'" class="hb-seven">
        <label v-for="(day,i) in 'LMXJVSD'" :key="day">{{ day }}<br><input v-model="form.weekdays" type="checkbox" :value="i"></label>
      </div>
      <label v-if="frequency === 'once'">Fecha<input v-model="form.once" type="date" required></label>
      <label v-if="frequency === 'weekly'">Veces<input v-model.number="form.weeklyTarget" type="number" min="1" max="7" required></label>
      <label v-if="android || form.reminder" class="day-toggle"><input type="checkbox" :checked="!!form.reminder" :disabled="asking" @change="enable"> Recordatorio Android</label>
      <small v-else>Los recordatorios están disponibles en Android.</small>
      <label v-if="form.reminder">Hora<input v-model="form.reminder" type="time" required></label>
      <p v-if="warning" role="alert">{{ warning }}</p>
      <div class="form-actions">
        <button v-if="habit" type="button" class="button danger" @click="emit('delete')">Eliminar</button>
        <button class="button primary" :disabled="asking">Guardar hábito</button>
      </div>
    </form>
  </AppDialog>
</template>
