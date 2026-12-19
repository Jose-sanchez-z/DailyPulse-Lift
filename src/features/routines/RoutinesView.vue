<script setup>
import { ref } from 'vue'
import { CalendarDays, Copy, Dumbbell, Pencil, Play, Plus, Trash2 } from 'lucide-vue-next'
import { weekdays } from '../../domain/calendar.js'
import { calisthenicsTemplates, copyTemplate } from '../../domain/calisthenics.js'
import RoutineEditor from './RoutineEditor.vue'

const props = defineProps({ routines: Array, sessions: Array, saveRoutine: Function, deleteRoutine: Function })
const emit = defineEmits(['start'])
const editor = ref(null)
const message = ref('')

function remove(routine) {
  if (window.confirm(`¿Eliminar la rutina «${routine.name}»? Tus sesiones se conservarán.`)) {
    props.deleteRoutine(routine.id)
  }
}

async function useTemplate(template) {
  message.value = ''
  if (await props.saveRoutine(copyTemplate(template))) {
    message.value = `Plantilla «${template.name}» copiada. Ya puedes editarla en tus rutinas.`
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

    <div class="section-heading templates-heading">
      <div><h2>Plantillas de calistenia</h2><p>Cópialas a tus rutinas para editarlas sin tocar las tuyas.</p></div>
    </div>
    <p v-if="message" class="notice" role="status">{{ message }}</p>
    <div class="template-grid">
      <article v-for="template in calisthenicsTemplates" :key="template.id" class="panel template-card">
        <header>
          <div>
            <span class="badge above">{{ template.level }}</span>
            <h3>{{ template.name }}</h3>
            <p>{{ template.description }}</p>
          </div>
        </header>
        <ul>
          <li v-for="day in template.days" :key="day.weekday">
            <strong>{{ weekdays[day.weekday] }} · {{ day.name }}</strong>
            <small>{{ day.exercises.map(item => item.name).join(' · ') }}</small>
          </li>
        </ul>
        <button class="button button-outline" @click="useTemplate(template)"><Copy :size="16" /> Copiar plantilla</button>
      </article>
    </div>
  </section>
</template>
