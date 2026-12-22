export function elapsed(start, saved, now, limit) {
  return Math.min(limit || Infinity, saved + (start === null ? 0 : Math.max(0, now - start) / 1000))
}

export function timeFactor(unit) {
  const name = unit.trim().toLowerCase()
  if (['min', 'minuto', 'minutos', 'mins'].includes(name)) return 60
  if (['h', 'hora', 'horas'].includes(name)) return 3600
  if (['s', 'seg', 'segundos', 'segundo'].includes(name)) return 1
  return 0
}
