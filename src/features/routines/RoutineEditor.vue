<script setup>
import { computed, reactive, ref } from 'vue'
import { ArrowDown, ArrowLeft, ArrowUp, Copy, Plus, Trash2 } from 'lucide-vue-next'
import { weekdays } from '../../domain/calendar.js'
import { chains } from '../../domain/calisthenics.js'
import { exerciseKey, id, modes, muscleGroups } from '../../domain/workout.js'
import { makeExercise } from '../../data/seed.js'

const props = defineProps({ routine: Object, routines: Array, sessions: Array, persist: Function })
const emit = defineEmits(['close'])
const name = ref(props.routine?.name ?? '')
const days = reactive(weekdays.map((label, i) => {
  const stored = props.routine?.days.find(day => day.weekday === i)
  return stored ? { ...stored, exercises: stored.exercises.map(exercise => ({ ...exercise })), enabled: true }
    : { weekday: i, name: label, enabled: false, exercises: [] }
}))
const error = ref('')
const busy = ref(false)
const library = computed(() => {
  const items = [...props.sessions.flatMap(session => session.exercises),
    ...props.routines.flatMap(routine => routine.days.flatMap(day => day.exercises))]
  return [...new Map(items.map(item => [exerciseKey(item), item])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
})

function toggle(day, enabled) {
  day.enabled = enabled
  if (enabled && !day.exercises.length) day.exercises.push(makeExercise())
}

function move(exercises, from, to) {
  const [exercise] = exercises.splice(from, 1)
  exercises.splice(to, 0, exercise)
}

function reuse(exercise, key) {
  if (!key) {
    exercise.exerciseId = id()
    exercise.progressionId = null
    exercise.level = 0
    return
  }
  const existing = library.value.find(item => exerciseKey(item) === key)
  exercise.exerciseId = existing.exerciseId
  exercise.name = existing.name
  exercise.muscleGroup = existing.muscleGroup ?? exercise.muscleGroup
  exercise.progressionId = existing.progressionId ?? null
  exercise.level = existing.level ?? 0
}

function setLevel(exercise, index) {
  const chain = chains[exercise.progressionId]
  const variant = chain?.levels[index]
  if (!variant) return
  const mode = variant.mode ?? 'reps'
  exercise.level = index
  exercise.name = variant.name
  exercise.mode = mode
  exercise.target = variant.target ?? chain.target
  if (variant.muscleGroup) exercise.muscleGroup = variant.muscleGroup
  exercise.exerciseId = `cal-${chain.id}-${index}-${mode}`
}

async function submit() {
  if (busy.value) return
  error.value = ''
  const enabled = days.filter(day => day.enabled)
  if (!name.value.trim() || !enabled.length || enabled.some(day =>
    !day.name.trim() || !day.exercises.length || day.exercises.some(item => !item.name.trim()))) {
    error.value = 'Escribe un nombre y agrega al menos un ejercicio a cada día activo.'
    return
  }
  const routine = {
    id: props.routine?.id ?? id(), name: name.value.trim(),
    days: enabled.map(day => ({
      weekday: day.weekday, name: day.name.trim(),
      exercises: day.exercises.map(item => ({ ...item, name: item.name.trim() })),
    })),
  }
  busy.value = true
  if (await props.persist(routine)) emit('close')
  busy.value = false
}
</script>

<template>
  <section class="editor-page">
    <button class="button ghost back-button" @click="emit('close')"><ArrowLeft :size="17" /> Volver a rutinas</button>
    <div class="page-heading"><h1>{{ routine ? 'Editar rutina' : 'Crear rutina' }}</h1><p>Configura tus días y ejercicios.</p></div>
    <form class="form" @submit.prevent="submit">
      <label>Nombre de la rutina<input v-model="name" required maxlength="120" placeholder="Ej. Torso – Pierna"></label>
      <section v-for="(day, i) in days" :key="i" class="panel editor-day">
        <label class="day-toggle"><input type="checkbox" :checked="day.enabled" @change="toggle(day, $event.target.checked)">
          {{ weekdays[i] }}</label>
        <div v-if="day.enabled" class="form day-content">
          <label>Enfoque del día<input v-model="day.name" required maxlength="120" placeholder="Ej. Empuje"></label>
          <fieldset v-for="(exercise, index) in day.exercises" :key="exercise.id" class="exercise-editor">
            <legend>Ejercicio {{ index + 1 }}</legend>
            <div class="exercise-actions">
              <button type="button" class="icon-button" aria-label="Mover arriba" :disabled="index === 0"
                @click="move(day.exercises, index, index - 1)"><ArrowUp :size="18" /></button>
              <button type="button" class="icon-button" aria-label="Mover abajo" :disabled="index === day.exercises.length - 1"
                @click="move(day.exercises, index, index + 1)"><ArrowDown :size="18" /></button>
              <button type="button" class="icon-button" aria-label="Duplicar ejercicio"
                @click="day.exercises.splice(index + 1, 0, { ...exercise, id: id() })"><Copy :size="17" /></button>
              <button type="button" class="icon-button danger" aria-label="Eliminar ejercicio"
                @click="day.exercises.splice(index, 1)"><Trash2 :size="18" /></button>
            </div>
            <label>Nombre del ejercicio<input v-model="exercise.name" required maxlength="120" placeholder="Ej. Remo con mancuerna"></label>
            <div class="form-grid">
              <label>Modalidad<select v-model="exercise.mode" :disabled="Boolean(exercise.progressionId)">
                <option v-for="(mode, key) in modes" :key="key" :value="key">{{ mode.label }}</option>
              </select></label>
              <label>Grupo muscular<select v-model="exercise.muscleGroup">
                <option v-for="group in muscleGroups" :key="group" :value="group">{{ group }}</option>
              </select></label>
              <label v-if="exercise.progressionId && chains[exercise.progressionId]" class="progression-select">Nivel de progresión
                <select :value="exercise.level" @change="setLevel(exercise, Number($event.target.value))">
                  <option v-for="(variant, levelIndex) in chains[exercise.progressionId].levels" :key="levelIndex"
                    :value="levelIndex">{{ levelIndex + 1 }}. {{ variant.name }}</option>
                </select>
              </label>
              <label>Historial<select :value="library.some(item => exerciseKey(item) === exerciseKey(exercise)) ? exerciseKey(exercise) : ''"
                @change="reuse(exercise, $event.target.value)">
                <option value="">Historial independiente</option>
                <option v-for="item in library.filter(item => item.mode === exercise.mode)" :key="exerciseKey(item)" :value="exerciseKey(item)">
                  {{ item.name }}
                </option>
              </select></label>
            </div>
            <div class="form-grid">
              <label>Series<input v-model.number="exercise.setCount" type="number" inputmode="numeric" required min="1" max="50"></label>
              <label>{{ modes[exercise.mode].target }}<input v-model.number="exercise.target" type="number" inputmode="numeric" required min="1" max="99999"></label>
              <label>Descanso (s)<input v-model.number="exercise.rest" type="number" inputmode="numeric" required min="0" max="9999"></label>
            </div>
          </fieldset>
          <button type="button" class="button button-outline" @click="day.exercises.push(makeExercise())"><Plus :size="17" /> Añadir ejercicio</button>
        </div>
      </section>
      <p v-if="error" class="notice error" role="alert">{{ error }}</p>
      <button type="submit" class="button primary" :disabled="busy">Guardar rutina</button>
    </form>
  </section>
</template>
