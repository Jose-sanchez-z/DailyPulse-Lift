<script setup>
import { computed } from 'vue'

const props = defineProps({
  points: { type: Array, default: () => [] },
  unit: { type: String, default: '' },
  color: { type: String, default: 'var(--lime)' },
  emptyText: { type: String, default: 'Sin datos todavía.' },
})
const width = 320
const height = 160
const pad = { top: 14, right: 12, bottom: 26, left: 40 }
const chart = computed(() => {
  const values = props.points.map(point => Number(point.value))
  if (!values.length) return null
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const span = rawMax - rawMin || Math.max(1, rawMax * 0.1)
  const min = rawMin === rawMax ? Math.max(0, rawMin - 1) : Math.max(0, rawMin - span * 0.15)
  const max = rawMax === rawMin ? rawMax + 1 : rawMax + span * 0.15
  const plotW = width - pad.left - pad.right
  const plotH = height - pad.top - pad.bottom
  const x = index => props.points.length === 1 ? pad.left + plotW / 2 : pad.left + (index * plotW) / (props.points.length - 1)
  const y = value => pad.top + plotH - ((value - min) / (max - min)) * plotH
  const coords = props.points.map((point, index) => ({ ...point, x: x(index), y: y(Number(point.value)) }))
  const ticks = [min, (min + max) / 2, max]
  return {
    coords,
    line: coords.map(point => `${point.x},${point.y}`).join(' '),
    ticks: ticks.map(value => ({ y: y(value), value })),
    labelIndexes: [...new Set([0, Math.floor((props.points.length - 1) / 2), props.points.length - 1])]
      .filter(index => index >= 0 && index < props.points.length),
  }
})
const format = value => new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 }).format(value)
</script>

<template>
  <div class="chart-wrap">
    <p v-if="!chart" class="empty">{{ emptyText }}</p>
    <svg v-else class="chart-svg" :viewBox="`0 0 ${width} ${height}`" role="img" :aria-label="'Gráfica de ' + unit">
      <line v-for="tick in chart.ticks" :key="tick.y" :x1="pad.left" :x2="width - pad.right"
        :y1="tick.y" :y2="tick.y" class="chart-grid" />
      <text v-for="tick in chart.ticks" :key="'t' + tick.y" :x="pad.left - 6" :y="tick.y + 4"
        class="chart-axis" text-anchor="end">{{ format(tick.value) }}</text>
      <polyline :points="chart.line" fill="none" :stroke="color" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" />
      <g v-for="(point, index) in chart.coords" :key="index">
        <circle :cx="point.x" :cy="point.y" r="3.5" :fill="color">
          <title>{{ point.label }}: {{ format(point.value) }} {{ unit }}</title>
        </circle>
      </g>
      <template v-for="index in chart.labelIndexes" :key="'l' + index">
        <text :x="chart.coords[index].x" :y="height - 6" class="chart-axis" text-anchor="middle">
          {{ chart.coords[index].label }}
        </text>
      </template>
    </svg>
  </div>
</template>
