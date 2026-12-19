<script setup>
import { computed, ref } from 'vue'
import {
  ArrowRight, BookOpen, CalendarDays, Check, Crosshair, Droplets, Dumbbell, Flame, Footprints,
  Minus, Moon, MoreHorizontal, Plus, Salad, Zap,
} from 'lucide-vue-next'
import { dateKey, offsetDate, weekday } from '../../domain/calendar.js'
import {
  averageCompliance, habitProgress, habitStats, weeklyAdherence,
} from '../../domain/habits.js'
import HabitEditor from './HabitEditor.vue'

const props = defineProps({
  habits: Array, routines: Array, sessions: { type: Array, default: () => [] }, date: Date,
  saveHabit: Function, deleteHabit: Function, addAmount: Function,
})
const emit = defineEmits(['toggle', 'start', 'routines'])
const editor = ref(false)
const busy = ref(false)
const icons = { water: Droplets, movement: Footprints, sleep: Moon, reading: BookOpen, focus: Crosshair, nutrition: Salad }
const today = computed(() => dateKey(props.date))
const done = computed(() => props.habits.filter(habit => habit.dates.includes(today.value)).length)
const percent = computed(() => props.habits.length ? Math.round(100 * done.value / props.habits.length) : 0)
const formattedDate = computed(() => props.date.toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' }))
const plans = computed(() => props.routines.flatMap(routine =>
  routine.days.filter(day => day.weekday === weekday(props.date)).map(day => ({ routine, day }))))
const week = computed(() => Array.from({ length: 7 }, (_, i) => {
  const date = offsetDate(props.date, i - weekday(props.date))
  const key = dateKey(date)
  return {
    key, day: date.getDate(), label: date.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', ''),
    done: props.habits.some(habit => habit.dates.includes(key)),
  }
}))
const adherence = computed(() => weeklyAdherence(props.routines, props.sessions, props.date))
const habitsWeek = computed(() => averageCompliance(props.habits, props.date))
const progressOf = habit => habitProgress(habit, today.value)
const statsOf = habit => habitStats(habit, props.date)

async function submit(changes) {
  if (busy.value) return
  busy.value = true
  if (await props.saveHabit(editor.value.id, changes)) editor.value = false
  busy.value = false
}

async function remove() {
  if (busy.value || !window.confirm(`¿Eliminar el hábito «${editor.value.name}» y su historial?`)) return
  busy.value = true
  if (await props.deleteHabit(editor.value.id)) editor.value = false
  busy.value = false
}
</script>

<template>
  <section class="hero">
    <div class="hero-copy">
      <div class="eyebrow"><CalendarDays :size="15" /> {{ formattedDate }}</div>
      <h1>Tu pulso de hoy<span>.</span></h1>
      <p>{{ done }} de {{ habits.length }} hábitos completados</p>
    </div>
    <div class="hero-graphics" aria-hidden="true">
      <div class="hero-orbit"></div>
      <div class="hero-ring" :style="{ '--progress': percent + '%' }">
        <div class="hero-ring-core"><Zap :size="17" /><strong>{{ percent }}<small>%</small></strong><span>Hábitos</span></div>
      </div>
    </div>
  </section>

  <div class="dashboard-grid">
    <section class="habits-section">
      <div class="section-heading">
        <div><h2>Hábitos diarios</h2><p>Marca los hábitos que completes hoy.</p></div>
        <button class="button button-outline" @click="editor = {}"><Plus :size="17" /> <span>Añadir hábito</span></button>
      </div>
      <div v-if="!habits.length" class="panel empty">Añade un hábito para empezar tu checklist.</div>
      <ul v-else class="habit-list">
        <li v-for="habit in habits" :key="habit.id" class="habit-row" :class="{ 'habit-done': habit.dates.includes(today) }">
          <button class="habit-main" :aria-label="habit.name" :aria-pressed="habit.dates.includes(today)"
            @click="emit('toggle', habit.id, today)">
            <span class="habit-icon" :class="'icon-' + habit.icon"><component :is="icons[habit.icon]" :size="21" /></span>
            <span class="habit-label">
              <strong>{{ habit.name }}</strong>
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
            <span class="checkbox"><Check v-if="habit.dates.includes(today)" :size="16" :stroke-width="3" /></span>
          </button>
          <span v-if="progressOf(habit).target > 0" class="habit-quantity-actions">
            <button class="icon-button" :aria-label="'Restar a ' + habit.name"
              @click="emit('add', habit.id, today, -progressOf(habit).step)"><Minus :size="16" /></button>
            <button class="icon-button quantity-add" :aria-label="'Sumar a ' + habit.name"
              @click="emit('add', habit.id, today, progressOf(habit).step)"><Plus :size="16" /></button>
          </span>
          <button class="icon-button habit-edit" :aria-label="'Editar ' + habit.name" @click="editor = habit"><MoreHorizontal :size="19" /></button>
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

      <section class="panel week-card">
        <h3>Tu semana</h3>
        <ol>
          <li v-for="day in week" :key="day.key">
            <span>{{ day.label }}</span>
            <span class="week-day" :class="{ 'week-today': day.key === today, 'week-done': day.done }"
              :aria-current="day.key === today ? 'date' : undefined"
              :aria-label="day.done ? day.day + ', con hábitos completados' : String(day.day)">{{ day.day }}</span>
          </li>
        </ol>
      </section>
    </aside>
  </div>

  <HabitEditor v-if="editor" :habit="editor.id ? editor : undefined" @save="submit" @delete="remove" @close="editor = false" />
</template>
