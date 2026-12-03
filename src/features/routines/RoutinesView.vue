<script setup>
import { ref } from 'vue'
import { CalendarDays, Dumbbell, Pencil, Play, Plus, Trash2 } from 'lucide-vue-next'
import { weekdays } from '../../domain/calendar.js'
import RoutineEditor from './RoutineEditor.vue'

const props = defineProps({ routines: Array, sessions: Array, saveRoutine: Function, deleteRoutine: Function })
const emit = defineEmits(['start'])
const editor = ref(null)

function remove(routine) {
  if (window.confirm(`¿Eliminar la rutina «${routine.name}»? Tus sesiones se conservarán.`)) {
    props.deleteRoutine(routine.id)
  }
}
</script>

<template>
  <RoutineEditor v-if="editor" :routine="editor.routine" :routines="routines" :sessions="sessions"
    :persist="saveRoutine" @close="editor = null" />
  <section v-else>
    <div class="page-heading heading-with-action">
      <div><h1>Rutinas</h1><p>Organiza tu semana de entrenamiento.</p></div>
      <button class="button primary" @click="editor = {}"><Plus :size="18" /> Crear Rutina</button>
    </div>
    <div v-if="!routines.length" class="panel empty">Crea una rutina para programar tu primer entrenamiento.</div>
    <div v-else class="stack">
      <article v-for="routine in routines" :key="routine.id" class="panel routine-card">
        <header class="routine-header">
          <span class="training-icon"><Dumbbell :size="21" /></span>
          <div><h2>{{ routine.name }}</h2><p>{{ routine.days.length }} días de entrenamiento</p></div>
          <button class="icon-button" :aria-label="'Editar ' + routine.name" @click="editor = { routine }"><Pencil :size="18" /></button>
          <button class="icon-button danger" :aria-label="'Eliminar ' + routine.name" @click="remove(routine)"><Trash2 :size="18" /></button>
        </header>
        <ul class="routine-days">
          <li v-for="day in routine.days" :key="day.weekday">
            <CalendarDays :size="18" />
            <div><strong>{{ day.name }}</strong><small>{{ weekdays[day.weekday] }} · {{ day.exercises.length }} ejercicios</small></div>
            <button class="button button-outline" :aria-label="'Iniciar ' + day.name" @click="emit('start', routine.id, day.weekday)">
              <Play :size="15" /> <span>Iniciar</span>
            </button>
          </li>
        </ul>
      </article>
    </div>
  </section>
</template>
