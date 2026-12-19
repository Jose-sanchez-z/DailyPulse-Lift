<script setup>
import { computed, reactive, ref, shallowRef } from 'vue'
import {
  Activity, AlertTriangle, Archive, Calculator, ChevronRight, Download, History, Scale, Trophy, Upload,
} from 'lucide-vue-next'
import AppDialog from '../../components/AppDialog.vue'
import LineChart from '../../components/LineChart.vue'
import { decodeBackup, encodeBackup } from '../../data/backup.js'
import { dateKey } from '../../domain/calendar.js'
import { habitHeatmap, habitStats } from '../../domain/habits.js'
import {
  bodyweightSeries, exerciseLibrary, exerciseSeries, metricLabels, weeklyMuscleSets,
} from '../../domain/progress.js'
import { plateCalculator } from '../../domain/tools.js'
import {
  clock, latestBodyweight, modes, muscleGroups, number, recordLabels, relativeStrength, usesLoad,
} from '../../domain/workout.js'
import { exportFile } from '../../platform/exportFile.js'

const props = defineProps({
  state: Object, records: Map, importState: Function, markBackup: Function, addBodyweight: Function,
  stagnation: { type: Map, default: () => new Map() },
})
const emit = defineEmits(['session'])
const fileInput = ref(null)
const pending = shallowRef(null)
const busy = ref(false)
const message = ref('')
const error = ref('')
const selectedKey = ref('')
const weightMessage = ref('')
const weightError = ref('')
const weightForm = reactive({ date: dateKey(), kg: '' })
const plateTarget = ref(60)
const now = new Date()

const bodyweightList = computed(() => props.state.settings?.bodyweight ?? [])
const latestWeight = computed(() => latestBodyweight(bodyweightList.value))
const bodyweightPoints = computed(() => {
  const series = bodyweightSeries(bodyweightList.value)
  return series.map(entry => ({ label: entry.label, value: entry.value }))
})
const weightSuggest = computed(() => {
  const series = bodyweightSeries(bodyweightList.value)
  return series.slice(-1)[0]?.value ?? 0
})

const exerciseOptions = computed(() => exerciseLibrary(props.state.sessions))
const activeKey = computed(() => selectedKey.value || exerciseOptions.value[0]?.key || '')
const activeExercise = computed(() => exerciseOptions.value.find(item => item.key === activeKey.value))
const activeSeries = computed(() => exerciseSeries(props.state.sessions, activeKey.value, bodyweightList.value))
const labels = computed(() => metricLabels(activeExercise.value?.mode ?? 'weight'))
const primaryPoints = computed(() => activeSeries.value.map(point => ({ label: point.label, value: point.best })))
const secondaryPoints = computed(() => activeSeries.value.map(point => ({ label: point.label, value: point.total })))
const activeRelative = computed(() => {
  if (!activeExercise.value || !usesLoad(activeExercise.value.mode) || !latestWeight.value) return null
  const last = activeSeries.value.at(-1)
  return last ? relativeStrength(last.best, latestWeight.value) : null
})

const stagnationList = computed(() => [...(props.stagnation?.values?.() ?? [])])

const palette = ['#c9f179', '#87cad8', '#f2aab4', '#f0ce90', '#c4b0f4', '#97dab6', '#f3c685', '#a9c6ff', '#d6d6a0']
const groupColors = new Map(muscleGroups.map((group, index) => [group, palette[index % palette.length]]))
const muscleChart = computed(() => {
  const weeks = weeklyMuscleSets(props.state.sessions, now, 8)
  const totals = weeks.map(week => Object.values(week.groups).reduce((sum, value) => sum + value, 0))
  const max = Math.max(1, ...totals)
  const width = 340
  const height = 180
  const pad = { top: 12, right: 8, bottom: 28, left: 28 }
  const plotW = width - pad.left - pad.right
  const plotH = height - pad.top - pad.bottom
  const slot = plotW / weeks.length
  const barW = Math.min(26, slot * 0.62)
  const segments = []
  const bars = []
  weeks.forEach((week, index) => {
    const x = pad.left + index * slot + (slot - barW) / 2
    let acc = 0
    for (const group of muscleGroups) {
      const count = week.groups[group] ?? 0
      if (!count) continue
      const y = pad.top + plotH - ((acc + count) / max) * plotH
      const h = (count / max) * plotH
      segments.push({
        key: `${week.start}-${group}`, x, y, width: barW, height: h,
        color: groupColors.get(group), group, count, label: week.label,
      })
      acc += count
    }
    bars.push({ x: pad.left + index * slot + slot / 2, label: week.label, key: week.start })
  })
  const legend = muscleGroups.map(group => ({
    group, color: groupColors.get(group),
    total: weeks.reduce((sum, week) => sum + (week.groups[group] ?? 0), 0),
  })).filter(item => item.total > 0)
  return { width, height, pad, plotW, plotH, segments, bars, legend, hasData: totals.some(total => total > 0) }
})

const habitRows = computed(() => props.state.habits.map(habit => ({
  habit, stats: habitStats(habit, now), days: habitHeatmap(habit, now, 90),
})))

const lastBackupAt = computed(() => props.state.settings?.lastBackupAt ?? null)
const lastBackupLabel = computed(() => lastBackupAt.value
  ? new Date(lastBackupAt.value).toLocaleString('es-CO', { dateStyle: 'medium', timeStyle: 'short' })
  : 'Nunca')
const backupStale = computed(() => !lastBackupAt.value || Date.now() - lastBackupAt.value > 7 * 86400000)
const backupWarning = computed(() => !lastBackupAt.value
  ? 'Aún no has creado ningún respaldo. Exporta una copia para proteger tus datos.'
  : 'Han pasado más de 7 días desde tu último respaldo. Exporta una copia para proteger tus datos.')

const plateResult = computed(() => plateCalculator(Number(plateTarget.value) || 0, 20))
const plateLabel = computed(() => plateResult.value.achievable
  ? `Configuración exacta: ${number.format(plateResult.value.total)} kg`
  : `Más cercano: ${number.format(plateResult.value.total)} kg (faltan ${number.format(Math.abs(plateResult.value.remainder))} kg)`)

function relativeFor(record) {
  const oneRm = record.metrics?.epley?.value
  if (!oneRm || !latestWeight.value) return null
  return relativeStrength(oneRm, latestWeight.value)
}

async function download() {
  error.value = ''
  message.value = ''
  try {
    await exportFile(`DailyPulse-${dateKey()}.json`, encodeBackup(props.state))
    if (props.markBackup) await props.markBackup()
    message.value = 'Respaldo preparado y fecha de último respaldo actualizada.'
  } catch {
    error.value = 'No se pudo exportar el respaldo.'
  }
}

async function submitBodyweight() {
  weightError.value = ''
  weightMessage.value = ''
  const kg = Number(weightForm.kg)
  if (!weightForm.date || !Number.isFinite(kg) || kg < 20 || kg > 999) {
    weightError.value = 'Introduce una fecha y un peso válido entre 20 y 999 kg.'
    return
  }
  if (await props.addBodyweight({ date: weightForm.date, kg })) {
    weightMessage.value = 'Peso corporal registrado.'
    weightForm.kg = ''
  } else {
    weightError.value = 'No se pudo guardar el peso corporal.'
  }
}

async function selectFile(event) {
  const file = event.target.files[0]
  event.target.value = ''
  if (!file) return
  error.value = ''
  message.value = ''
  try {
    pending.value = decodeBackup(await file.text())
  } catch (cause) {
    error.value = cause.message
  }
}

async function restore() {
  if (busy.value) return
  busy.value = true
  if (await props.importState(pending.value)) {
    pending.value = null
    message.value = 'Respaldo importado.'
  }
  busy.value = false
}

const formatDate = timestamp => new Date(timestamp).toLocaleDateString('es-CO', { dateStyle: 'medium' })
</script>

<template>
  <section>
    <div class="page-heading"><h1>Progreso &amp; Ajustes</h1><p>Revisa tus sesiones, tus marcas y tus respaldos.</p></div>
    <div class="progress-grid">
      <section class="panel progress-card">
        <h2><History :size="22" /> Historial de sesiones</h2>
        <p v-if="!state.sessions.length" class="empty">Todavía no tienes sesiones registradas.</p>
        <ul v-else class="detail-list">
          <li v-for="session in state.sessions.slice().reverse()" :key="session.id">
            <button class="history-row" @click="emit('session', session.id)">
              <span><strong>{{ session.dayName }}</strong><small>{{ formatDate(session.startedAt) }} · {{ session.routineName }}</small></span>
              <span class="history-time">{{ clock(Math.floor((session.endedAt - session.startedAt) / 1000)) }}</span>
              <ChevronRight :size="19" />
            </button>
          </li>
        </ul>
      </section>
      <section class="panel progress-card">
        <h2><Trophy :size="22" /> Récords personales</h2>
        <p v-if="!records.size" class="empty">Tus primeras marcas aparecerán al terminar una sesión.</p>
        <ul v-else class="record-list">
          <li v-for="[key, record] in records" :key="key">
            <div><strong>{{ record.name }}</strong><small>{{ modes[record.mode].label }}</small>
              <small v-if="relativeFor(record)" class="relative-line">Fuerza relativa: {{ number.format(relativeFor(record)) }} × peso corporal</small>
            </div>
            <dl>
              <div v-for="({ value }, metric) in record.metrics" :key="metric">
                <dt>{{ recordLabels[metric] }}</dt><dd>{{ number.format(value) }} {{ modes[record.mode].unit }}</dd>
              </div>
            </dl>
          </li>
        </ul>
      </section>

      <section class="panel progress-card wide-card">
        <h2><Activity :size="22" /> Progreso por ejercicio</h2>
        <p v-if="!exerciseOptions.length" class="empty">Completa sesiones para ver tus gráficas.</p>
        <template v-else>
          <label class="inline-label">Ejercicio
            <select :value="activeKey" class="inline-select" @change="selectedKey = $event.target.value">
              <option v-for="item in exerciseOptions" :key="item.key" :value="item.key">{{ item.name }} · {{ modes[item.mode].label }}</option>
            </select>
          </label>
          <p v-if="activeRelative" class="muted">Fuerza relativa actual: <strong>{{ number.format(activeRelative) }} × peso corporal</strong></p>
          <div class="charts-grid">
            <div>
              <h3>{{ labels.primary }} <small>({{ labels.primaryUnit }})</small></h3>
              <LineChart :points="primaryPoints" :unit="labels.primaryUnit" />
            </div>
            <div>
              <h3>{{ labels.secondary }} <small>({{ labels.secondaryUnit }})</small></h3>
              <LineChart :points="secondaryPoints" :unit="labels.secondaryUnit" />
            </div>
          </div>
        </template>
      </section>

      <section v-if="stagnationList.length" class="panel progress-card warning-card wide-card">
        <h2><AlertTriangle :size="22" /> Estancamiento detectado</h2>
        <p class="muted">Llevas 3 sesiones sin mejorar el volumen ni la mejor serie en estos ejercicios. Considera una descarga.</p>
        <ul class="detail-list">
          <li v-for="item in stagnationList" :key="item.key">
            <div><strong>{{ item.name }}</strong><small>{{ modes[item.mode].label }} · 3 sesiones sin progreso</small></div>
            <span class="badge below">{{ item.label }}</span>
          </li>
        </ul>
      </section>

      <section class="panel progress-card wide-card">
        <h2><Activity :size="22" /> Series por grupo muscular</h2>
        <p v-if="!muscleChart.hasData" class="empty">Completa series de trabajo para ver el reparto semanal por grupo.</p>
        <template v-else>
          <div class="chart-wrap">
            <svg class="chart-svg" :viewBox="`0 0 ${muscleChart.width} ${muscleChart.height}`" role="img" aria-label="Series por semana y grupo muscular">
              <line v-for="tick in 4" :key="tick" :x1="muscleChart.pad.left" :x2="muscleChart.width - muscleChart.pad.right"
                :y1="muscleChart.pad.top + (muscleChart.plotH * (tick - 1)) / 3"
                :y2="muscleChart.pad.top + (muscleChart.plotH * (tick - 1)) / 3" class="chart-grid" />
              <rect v-for="segment in muscleChart.segments" :key="segment.key" :x="segment.x" :y="segment.y"
                :width="segment.width" :height="Math.max(0, segment.height)" :fill="segment.color" rx="2">
                <title>{{ segment.group }} · semana {{ segment.label }}: {{ segment.count }} series</title>
              </rect>
              <text v-for="bar in muscleChart.bars" :key="bar.key" :x="bar.x" :y="muscleChart.height - 7"
                class="chart-axis" text-anchor="middle">{{ bar.label }}</text>
            </svg>
          </div>
          <ul class="chart-legend">
            <li v-for="item in muscleChart.legend" :key="item.group">
              <span class="legend-dot" :style="{ background: item.color }"></span>{{ item.group }} <strong>{{ item.total }}</strong>
            </li>
          </ul>
        </template>
      </section>

      <section class="panel progress-card wide-card">
        <h2><Activity :size="22" /> Estadísticas de hábitos</h2>
        <p v-if="!habitRows.length" class="empty">Añade hábitos para ver su cumplimiento y mapa de calor.</p>
        <div v-else class="habit-stats-list">
          <article v-for="row in habitRows" :key="row.habit.id" class="habit-stat-card">
            <header>
              <div><strong>{{ row.habit.name }}</strong><small>{{ row.habit.goal || 'Sin meta descriptiva' }}</small></div>
              <span class="badge">Racha {{ row.stats.current }} {{ row.stats.unit }}</span>
            </header>
            <div class="habit-stat-metrics">
              <span>Cumplimiento semanal <strong>{{ row.stats.weekly }}%</strong></span>
              <span>Cumplimiento mensual <strong>{{ row.stats.monthly }}%</strong></span>
              <span>Mejor racha histórica <strong>{{ row.stats.best }} {{ row.stats.unit }}</strong></span>
            </div>
            <div class="heatmap" role="img" :aria-label="'Mapa de calor de los últimos 90 días de ' + row.habit.name">
              <span v-for="day in row.days" :key="day.key" class="heatmap-cell" :class="{ done: day.done }" :title="`${day.label}: ${day.done ? 'completado' : 'sin marcar'}`"></span>
            </div>
            <small class="muted">Últimos 90 días</small>
          </article>
        </div>
      </section>

      <section class="panel progress-card wide-card">
        <h2><Scale :size="22" /> Peso corporal</h2>
        <form class="form bodyweight-form" @submit.prevent="submitBodyweight">
          <div class="form-grid two-columns">
            <label>Fecha<input v-model="weightForm.date" type="date" required></label>
            <label>Peso (kg)<input v-model="weightForm.kg" type="number" inputmode="decimal" min="20" max="999" step="0.1" required :placeholder="weightSuggest ? String(weightSuggest) : 'Ej. 72.5'"></label>
          </div>
          <button class="button primary" type="submit">Guardar peso</button>
        </form>
        <p v-if="weightMessage" class="notice" role="status">{{ weightMessage }}</p>
        <p v-if="weightError" class="notice error" role="alert">{{ weightError }}</p>
        <p class="muted">Peso actual: <strong>{{ latestWeight ? number.format(latestWeight) + ' kg' : 'Sin registro' }}</strong></p>
        <LineChart :points="bodyweightPoints" unit="kg" empty-text="Registra tu peso corporal para ver la evolución." />
      </section>

      <section class="panel progress-card">
        <h2><Calculator :size="22" /> Calculadora de discos</h2>
        <label class="inline-label">Peso total (kg)
          <input v-model.number="plateTarget" class="mini-input plate-input" type="number" min="20" max="999" step="0.5" inputmode="decimal">
        </label>
        <p class="muted">Barra de 20 kg · discos estándar en kg ({{ plateResult.perSide.length ? '' : 'sin discos' }})</p>
        <p v-if="plateResult.perSide.length" class="plate-result">
          <span v-for="item in plateResult.perSide" :key="item.plate" class="badge">{{ item.count }} × {{ item.plate }} kg</span>
          <small>por lado</small>
        </p>
        <p v-if="Number(plateTarget) >= 20" class="notice" :class="{ error: !plateResult.achievable }">{{ plateLabel }}</p>
        <p v-else class="notice error">El peso debe ser al menos el de la barra (20 kg).</p>
      </section>

      <section class="panel progress-card backup-card">
        <h2><Archive :size="21" /> Respaldo de datos</h2>
        <p class="muted">Exporta o restaura tus hábitos, rutinas, sesiones y ajustes con un archivo JSON.</p>
        <p class="backup-status">Último respaldo: <strong>{{ lastBackupLabel }}</strong></p>
        <p v-if="backupStale" class="notice warning" role="status"><AlertTriangle :size="15" /> {{ backupWarning }}</p>
        <div class="backup-actions">
          <button class="button button-outline" @click="download"><Download :size="17" /> Exportar respaldo</button>
          <button class="button button-outline" @click="fileInput.click()"><Upload :size="17" /> Importar respaldo</button>
          <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="selectFile">
        </div>
        <p v-if="message" class="notice" role="status">{{ message }}</p>
        <p v-if="error" class="notice error" role="alert">{{ error }}</p>
      </section>
    </div>
  </section>
  <AppDialog v-if="pending" title="Importar respaldo" @close="pending = null">
    <p class="muted">Este archivo contiene {{ pending.habits.length }} hábitos, {{ pending.routines.length }} rutinas y
      {{ pending.sessions.length }} sesiones. La importación reemplazará los datos locales.</p>
    <p v-if="pending.active" class="muted">También se restaurará una sesión en curso.</p>
    <div class="form-actions">
      <button class="button button-outline" @click="pending = null">Cancelar</button>
      <button class="button primary" :disabled="busy" @click="restore">Confirmar importación</button>
    </div>
  </AppDialog>
</template>
