<script setup>
import { ref, shallowRef } from 'vue'
import { Archive, ChevronRight, Download, History, Trophy, Upload } from 'lucide-vue-next'
import AppDialog from '../../components/AppDialog.vue'
import { decodeBackup, encodeBackup } from '../../data/backup.js'
import { dateKey } from '../../domain/calendar.js'
import { clock, modes, number, recordLabels } from '../../domain/workout.js'
import { exportFile } from '../../platform/exportFile.js'

const props = defineProps({ state: Object, records: Map, importState: Function })
const emit = defineEmits(['session'])
const fileInput = ref(null)
const pending = shallowRef(null)
const busy = ref(false)
const message = ref('')
const error = ref('')

async function download() {
  error.value = ''
  message.value = ''
  try {
    await exportFile(`DailyPulse-${dateKey()}.json`, encodeBackup(props.state))
    message.value = 'Respaldo preparado.'
  } catch {
    error.value = 'No se pudo exportar el respaldo.'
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
            <div><strong>{{ record.name }}</strong><small>{{ modes[record.mode].label }}</small></div>
            <dl>
              <div v-for="({ value }, metric) in record.metrics" :key="metric">
                <dt>{{ recordLabels[metric] }}</dt><dd>{{ number.format(value) }} {{ modes[record.mode].unit }}</dd>
              </div>
            </dl>
          </li>
        </ul>
      </section>
      <section class="panel progress-card backup-card">
        <h2><Archive :size="21" /> Respaldo de datos</h2>
        <p class="muted">Exporta o restaura tus hábitos, rutinas y sesiones con un archivo JSON.</p>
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
