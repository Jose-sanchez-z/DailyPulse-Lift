export const standardPlates = [25, 20, 15, 10, 5, 2.5, 1.25]

export function plateCalculator(target, bar = 20, plates = standardPlates) {
  const total = Number(target)
  if (!Number.isFinite(total) || total < bar) {
    return { target: total, bar, achievable: false, perSide: [], total: bar, remainder: total - bar }
  }
  const perSideWeight = (total - bar) / 2
  const perSide = []
  let remaining = perSideWeight
  for (const plate of [...plates].sort((a, b) => b - a)) {
    const count = Math.floor((remaining + 1e-9) / plate)
    if (count > 0) {
      perSide.push({ plate, count })
      remaining -= plate * count
    }
  }
  const achieved = bar + perSide.reduce((sum, item) => sum + item.plate * item.count, 0) * 2
  return {
    target: total,
    bar,
    achievable: Math.abs(achieved - total) < 1e-9,
    perSide,
    total: Math.round(achieved * 100) / 100,
    remainder: Math.round((total - achieved) * 100) / 100,
  }
}

export function pyramid(peak = 4) {
  const top = Math.max(1, Math.floor(peak))
  const up = Array.from({ length: top }, (_, index) => index + 1)
  return [...up, ...up.slice(0, -1).reverse()]
}

export function ladder(rungs = 5) {
  return Array.from({ length: Math.max(1, Math.floor(rungs)) }, (_, index) => index + 1)
}

export function tempoPhases(eccentric = 3, pause = 1, concentric = 1) {
  return [
    { name: 'Bajada', seconds: Math.max(0, Number(eccentric) || 0) },
    { name: 'Pausa', seconds: Math.max(0, Number(pause) || 0) },
    { name: 'Subida', seconds: Math.max(0, Number(concentric) || 0) },
  ].filter(phase => phase.seconds > 0)
}

export function tabataPhases(rounds = 8, work = 20, rest = 10) {
  const total = Math.max(1, Math.floor(rounds))
  return Array.from({ length: total }, (_, index) => ([
    { round: index + 1, name: 'Trabajo', seconds: Math.max(1, Math.floor(work)) },
    { round: index + 1, name: 'Descanso', seconds: Math.max(1, Math.floor(rest)) },
  ])).flat().slice(0, total * 2 - 1)
}

export function formatSeconds(seconds) {
  const value = Math.max(0, Math.ceil(seconds))
  const minutes = Math.floor(value / 60)
  const rest = value % 60
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}
