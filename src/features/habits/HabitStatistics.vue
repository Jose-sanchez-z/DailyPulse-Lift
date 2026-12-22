<script setup>
import { computed, ref } from 'vue'
import AppDialog from '../../components/AppDialog.vue'
import { dateKey, weekday } from '../../domain/calendar.js'
import { habitAmount, habitStats } from '../../domain/habits.js'
import { parseKey, due, scheduled } from '../../domain/habitSchedule.js'
import { achievements, medals } from '../../domain/habitStatistics.js'

const props = defineProps({ habits: Array, day: String, initial: String, unlocked: Array })
defineEmits(['close', 'select', 'edit'])
const selected = ref(props.initial ?? props.habits[0]?.id)
const habit = computed(() => props.habits.find(h => h.id === selected.value))
const stats = computed(() => habitStats(habit.value))
const global = computed(() => achievements(props.habits))
const month = ref(parseKey(props.day.slice(0,7) + '-01'))
const length = computed(() => new Date(month.value.getFullYear(), month.value.getMonth()+1, 0).getDate())
const key = n => dateKey(new Date(month.value.getFullYear(), month.value.getMonth(), n, 12))
const move = n => { month.value = new Date(month.value.getFullYear(), month.value.getMonth()+n, 1, 12) }
function status(day) {
  const h = habit.value
  if (h.dates.includes(day)) return 'completo'
  if (habitAmount(h, day)) return 'parcial'
  if (!scheduled(h, day)) return 'libre'
  return day < dateKey() && due(h, day) ? 'fallado' : 'pendiente'
}
</script>

<template>
  <AppDialog title="Progreso de hábitos" @close="$emit('close')">
    <div class="stack">
      <strong>Racha global · {{ global.perfect }} días perfectos</strong>
      <template v-if="habit">
        <div class="form"><label>Hábito<select v-model="selected"><option v-for="h in habits" :key="h.id" :value="h.id">{{ h.name }}</option></select></label></div>
        <button class="button button-outline" @click="$emit('edit', habit)">Editar hábito</button>
        <p>Racha actual {{ stats.current }} · Mejor {{ stats.best }} {{ stats.best === 1 ? stats.unit.slice(0,-1) : stats.unit }}</p>
        <div class="hb-metrics">
          <span>Semana<strong>{{ stats.weekly }}%</strong></span><span>Mes<strong>{{ stats.monthly }}%</strong></span>
          <span>Total<strong>{{ stats.total }}%</strong></span>
        </div>
        <small>Tasas hasta hoy. Las metas semanales se contabilizan al cerrar la semana o al día de hoy.</small>
        <div class="hb-head">
          <button class="icon-button" aria-label="Mes anterior" @click="move(-1)">‹</button>
          {{ month.toLocaleDateString('es', {month:'long',year:'numeric'}) }}
          <button class="icon-button" aria-label="Mes siguiente" @click="move(1)">›</button>
        </div>
        <div class="hb-seven hb-month">
          <span v-for="d in 'LMXJVSD'" :key="d">{{ d }}</span><span v-for="n in weekday(month)" :key="'blank'+n"></span>
          <button v-for="n in length" :key="n" :class="status(key(n))" :aria-label="key(n)+' '+status(key(n))" @click="$emit('select', key(n))">{{ n }}</button>
        </div>
        <small><span style="color:var(--lime)">● Completo</span> · <span style="color:#ffce8d">● Parcial</span> · <span style="color:var(--danger)">● Fallado</span> · Libre</small>
        <p v-for="note in habit.notes.filter(item => item.date.startsWith(key(1).slice(0,7)))" :key="note.date">{{ note.date }} · {{ note.text }}</p>
      </template>
      <h3>Medallas</h3>
      <div class="hb-pair">
        <span v-for="(name,id) in medals" :key="id" class="hb-medal" :class="{ earned: unlocked.includes(id) || global.earned.includes(id) }">
          {{ unlocked.includes(id) || global.earned.includes(id) ? '★' : '☆' }} {{ name }}
        </span>
      </div>
    </div>
  </AppDialog>
</template>
