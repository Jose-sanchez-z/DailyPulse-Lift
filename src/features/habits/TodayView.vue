<script setup>
import { computed, ref, watch } from 'vue'
import {
  ArrowRight, BookOpen, CalendarDays, Check, Crosshair, Droplets, Dumbbell, Flame, Footprints,
  Minus, Moon, MoreHorizontal, Plus, Salad, Zap,
} from 'lucide-vue-next'
import { dateKey, offsetDate, weekday } from '../../domain/calendar.js'
import {
  averageCompliance, habitProgress, habitStats, weeklyAdherence,
} from '../../domain/habits.js'
import HabitEditor from './HabitEditor.vue'

import AppDialog from '../../components/AppDialog.vue'
import HabitFocus from './HabitFocus.vue'
import HabitChallenges from './HabitChallenges.vue'
import HabitStatistics from './HabitStatistics.vue'
import { parseKey, periods, scheduled, shift, daySummary } from '../../domain/habitSchedule.js'
import './habits.css'

const props = defineProps({
  habits: Array, routines: Array, sessions: { type: Array, default: () => [] }, date: Date,
  saveHabit: Function, act: Function, medals: Array,
})
const emit = defineEmits(['start', 'routines'])
const editor = ref(false)
const busy = ref(false)
const icons = { water: Droplets, movement: Footprints, sleep: Moon, reading: BookOpen, focus: Crosshair, nutrition: Salad }
const today = computed(() => dateKey(props.date))
const selected = ref(today.value)
const filter = ref('Todos')
const dialog = ref('')
const target = ref()
const note = ref('')
watch(today, (day, previous) => { if (selected.value === previous && !dialog.value) selected.value = day })
const scheduledList = computed(() => props.habits.filter(h => scheduled(h, selected.value, selected.value < today.value) ||
  h.dates.includes(selected.value) || h.log.some(item => item.date === selected.value)))
const visible = computed(() => scheduledList.value.filter(h => filter.value === 'Todos' || filter.value === h.period))
const summary = computed(() => daySummary(props.habits, selected.value))
const selectedDate = computed(() => parseKey(selected.value))
const formattedDate = computed(() => selectedDate.value.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }))
const stats = computed(() => new Map(props.habits.map(h => [h.id, habitStats(h, props.date)])))
function open(name, habit) {
  target.value = habit
  note.value = habit?.notes.find(item => item.date === selected.value)?.text || ''
  dialog.value = name
}
async function saveNote() {
  if (await props.act(target.value.id, selected.value, 'note', note.value.trim())) dialog.value = ''
}
const focusTime = h => Math.floor(h.focus.filter(f => f.date === selected.value).reduce((total,f) => total + f.seconds, 0))
const plans = computed(() => props.routines.flatMap(routine =>
  routine.days.filter(day => day.weekday === weekday(props.date)).map(day => ({ routine, day }))))
const week = computed(() => Array.from({ length: 7 }, (_, i) => {
  const date = offsetDate(selectedDate.value, i - weekday(selectedDate.value))
  const key = dateKey(date)
  return {
    key, day: date.getDate(), label: date.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', ''),
    percent: daySummary(props.habits, key).percent,
  }
}))
const adherence = computed(() => weeklyAdherence(props.routines, props.sessions, props.date))
const habitsWeek = computed(() => averageCompliance(props.habits, props.date))
const progressOf = habit => habitProgress(habit, selected.value)
const statsOf = habit => stats.value.get(habit.id)

async function submit(changes) {
  if (busy.value) return
  busy.value = true
  if (await props.saveHabit(editor.value.id, changes, selected.value)) editor.value = false
  busy.value = false
}

async function remove() {
  if (busy.value || !window.confirm(`¿Eliminar el hábito «${editor.value.name}» y su historial?`)) return
  busy.value = true
  if (await props.act(editor.value.id, selected.value, 'delete')) editor.value = false
  busy.value = false
}
</script>

<template>
  <section class="hero">
    <div class="hero-copy">
      <div class="eyebrow"><CalendarDays :size="15" /> {{ formattedDate }}</div>
      <h1>{{ selected === today ? 'Tu pulso de hoy' : 'Tu pulso diario' }}<span>.</span></h1>
      <p>{{ summary.done }} de {{ summary.count }} hábitos previstos completados</p>
    </div>
    <div class="hero-graphics" aria-hidden="true">
      <div class="hero-orbit"></div>
      <div class="hero-ring" :style="{ '--progress': (summary.percent || 0) + '%' }">
        <div class="hero-ring-core"><Zap :size="17" /><strong>{{ summary.percent ?? 0 }}<small>%</small></strong><span>Hábitos</span></div>
      </div>
    </div>
  </section>

  <div class="dashboard-grid">
    <section class="habits-section">
      <div class="section-heading">
        <div><h2>Hábitos diarios</h2><p>Registra tu progreso por fecha.</p></div>
        <button class="button button-outline" @click="editor = {}"><Plus :size="17" /> <span>Añadir hábito</span></button>
      </div>
      <div class="panel hb-box">
        <div class="hb-head">
          <button class="icon-button" aria-label="Semana anterior" @click="selected = shift(selected,-7)">‹</button>
          <button class="button button-outline" @click="selected = today">Hoy</button>
          <button class="icon-button" aria-label="Semana siguiente" @click="selected = shift(selected,7)">›</button>
        </div>
        <div class="hb-seven">
          <button v-for="d in week" :key="d.key" :aria-pressed="selected === d.key" :aria-label="d.key" @click="selected = d.key">
            {{ d.label }}<strong>{{ d.day }}</strong>{{ d.percent === null ? '—' : d.percent + '%' }}
          </button>
        </div>
      </div>
      <div class="hb-actions">
        <button @click="open('challenges')">Retos de 30 días</button>
        <button @click="open('stats')">Estadísticas y medallas</button>
      </div>
      <div class="hb-actions hb-filters">
        <button v-for="p in ['Todos', ...periods]" :key="p" :aria-pressed="filter === p" @click="filter = p">{{ p }}</button>
      </div>
      <div v-if="!visible.length" class="panel empty">Sin hábitos para esta selección.</div>
      <ul v-else class="habit-list">
        <li v-for="habit in visible" :key="habit.id" class="habit-row hb-row" :style="{ '--accent': habit.color }" :class="{ 'habit-done': habit.dates.includes(selected) }">
          <button class="habit-main" :aria-label="habit.name" :aria-pressed="habit.dates.includes(selected)"
            @click="act(habit.id, selected, 'toggle')">
            <span class="habit-icon" :class="'icon-' + habit.icon"><component :is="icons[habit.icon]" :size="21" /></span>
            <span class="habit-label">
              <strong>{{ habit.name }}</strong>
              <small v-if="habit.period !== periods[0] || habit.once || habit.weeklyTarget">{{ habit.once ? 'Puntual · ' : habit.weeklyTarget ? habit.weeklyTarget + '/sem · ' : '' }}{{ habit.period }}</small>
              <small v-if="habit.goal">{{ habit.goal }}</small>
              <template v-if="progressOf(habit).target > 0">
                <span class="progress-track habit-progress-track" aria-hidden="true">
                  <span class="progress-fill" :style="{ width: progressOf(habit).percent + '%' }"></span>
                </span>
                <small>{{ progressOf(habit).value }} / {{ progressOf(habit).target }} {{ progressOf(habit).unit }}</small>
              </template>
            </span>
            <span class="habit-streak" :title="`Racha actual ${statsOf(habit).current} · Mejor ${statsOf(habit).best} ${statsOf(habit).unit}`">
              <Flame :size="15" /> {{ statsOf(habit).current }} <span>{{ statsOf(habit).unit }}</span>
            </span>
            <span class="checkbox"><Check v-if="habit.dates.includes(selected)" :size="16" :stroke-width="3" /></span>
          </button>
          <button class="icon-button habit-edit" :aria-label="'Editar ' + habit.name" @click="editor = habit"><MoreHorizontal :size="19" /></button>
          <div class="hb-actions hb-tools">
            <button @click="open('focus', habit)">Enfocar {{ focusTime(habit) ? '· ' + focusTime(habit) + ' s' : '' }}</button>
            <button @click="open('stats', habit)">Calendario</button>
            <button v-if="habit.dates.includes(selected)" @click="open('note', habit)">Nota</button>
          <span v-if="progressOf(habit).target > 0" class="habit-quantity-actions">
            <button class="icon-button" :aria-label="'Restar a ' + habit.name"
              @click="act(habit.id, selected, 'add', -progressOf(habit).step)"><Minus :size="16" /></button>
            <button class="icon-button quantity-add" :aria-label="'Sumar a ' + habit.name"
              @click="act(habit.id, selected, 'add', progressOf(habit).step)"><Plus :size="16" /></button>
          </span>
          </div>
        </li>
      </ul>
    </section>

    <aside class="dashboard-aside">
      <section class="panel week-card adherence-card">
        <h3>Adherencia semanal</h3>
        <p class="adherence-main">Entrenaste <strong>{{ adherence.done }}</strong> de <strong>{{ adherence.planned }}</strong> días programados</p>
        <span class="progress-track" aria-hidden="true">
          <span class="progress-fill" :style="{ width: adherence.percent + '%' }"></span>
        </span>
        <p class="adherence-sub">Hábitos esta semana: <strong>{{ habitsWeek }}%</strong></p>
      </section>

      <section>
        <div class="section-heading"><div><h2>Entrenamiento</h2><p>Tu rutina programada para hoy.</p></div></div>
        <div v-for="{ routine, day } in plans" :key="routine.id" class="panel training-card">
          <span class="training-icon"><Dumbbell :size="22" /></span>
          <h3>{{ day.name }}</h3>
          <p>{{ routine.name }}</p>
          <div class="training-count">{{ day.exercises.length }} ejercicios <span>·</span> {{ day.exercises.reduce((count, item) => count + item.setCount, 0) }} series</div>
          <button class="button primary full" @click="emit('start', routine.id, day.weekday)">Iniciar entrenamiento <ArrowRight :size="17" /></button>
        </div>
        <div v-if="!plans.length" class="panel training-card">
          <span class="training-icon"><Dumbbell :size="22" /></span>
          <h3>Día sin rutina programada</h3>
          <button class="button button-outline full" @click="emit('routines')">Ver rutinas <ArrowRight :size="17" /></button>
        </div>
      </section>

    </aside>
  </div>

  <HabitChallenges v-if="dialog === 'challenges'" :habits="habits" :save-habit="saveHabit" :act="act" @close="dialog = ''" />
  <HabitFocus v-if="dialog === 'focus'" :day="selected" :habit="target" :act="act" @close="dialog = ''" />
  <HabitStatistics v-if="dialog === 'stats'" :habits="habits" :unlocked="medals" :initial="target?.id" :day="selected"
    @close="dialog = ''" @select="selected = $event; filter = 'Todos'; dialog = ''" @edit="editor = $event; dialog = ''" />
  <AppDialog v-if="dialog === 'note'" title="Nota del día" @close="dialog = ''">
    <form class="form" @submit.prevent="saveNote">
      <label>{{ target.name }} · {{ selected }}<textarea v-model="note" maxlength="300"></textarea></label>
      <button class="button primary">Guardar nota</button>
    </form>
  </AppDialog>
  <HabitEditor v-if="editor" :day="selected" :habit="editor.id ? editor : undefined" @save="submit" @delete="remove" @close="editor = false" />
</template>
