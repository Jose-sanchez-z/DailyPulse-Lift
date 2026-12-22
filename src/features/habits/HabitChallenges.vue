<script setup>
import AppDialog from '../../components/AppDialog.vue'
import { challenges, stages } from '../../data/habitCatalog.js'
import { challengeProgress } from '../../domain/habitStatistics.js'
import { isPaused } from '../../domain/habitSchedule.js'
import { dateKey } from '../../domain/calendar.js'

const props = defineProps({ habits: Array, saveHabit: Function, act: Function })
defineEmits(['close'])
const linked = c => props.habits.find(h => h.challenge?.id === c.id)
const progress = c => challengeProgress(linked(c))
let busy = false
async function start(c) {
  if (busy || linked(c)) return
  busy = true
  const { category, ...fields } = c.habit
  await props.saveHabit(null, { ...fields, goal: 'Reto de 30 días', challenge: { id: c.id, pauses: [] } }, dateKey())
  busy = false
}
</script>

<template>
  <AppDialog title="Retos de 30 días" @close="$emit('close')">
    <p>Cada día completado te hace avanzar. Al pausar se suspenden el hábito y los avisos.</p>
    <div class="stack">
      <section v-for="c in challenges" :key="c.id" class="panel hb-box">
        <h3>{{ c.name }}</h3>
        <small>{{ c.habit.dailyTarget || '' }} {{ c.habit.unit }} · {{ c.habit.period }}</small>
        <template v-if="linked(c)">
          <p>{{ progress(c).finished ? 'Reto completado' : 'Día ' + progress(c).day + '/30 · ' + stages[progress(c).stage] }}</p>
          <progress :value="progress(c).count" max="30"></progress>
          <small>{{ progress(c).count }} de 30 completados</small>
          <p>{{ c.tips[progress(c).stage] }}</p>
          <button v-if="!progress(c).finished" class="button button-outline" @click="act(linked(c).id, dateKey(), 'pause')">
            {{ isPaused(linked(c)) ? 'Reanudar' : 'Pausar' }}
          </button>
        </template>
        <button v-else class="button primary" @click="start(c)">Iniciar reto</button>
        <details><summary>Ver etapas</summary>
          <p v-for="(tip,i) in c.tips" :key="tip">{{ i*10+1 }}–{{ (i+1)*10 }} · {{ stages[i] }}. {{ tip }}</p>
        </details>
      </section>
    </div>
  </AppDialog>
</template>
