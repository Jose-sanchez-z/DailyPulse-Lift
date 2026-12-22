export const stages = ['Arranque', 'Consolidación', 'Automatización']
export const categories = ['Hidratación y Salud', 'Sueño y Energía', 'Estudio y Enfoque', 'Nutrición', 'Mindfulness y Bienestar']

function template(category, name, icon, period, dailyTarget = 0, unit = '', step = 1) {
  return { category, name, icon, period, dailyTarget, unit, step, weeklyTarget: 0, weekdays: [], once: '' }
}
export const templates = [
  template(0, 'Beber agua', 'water', 'Cualquier hora', 8, 'vasos'),
  template(0, 'Movilidad y estiramiento', 'movement', 'Mañana', 10, 'min', 5),
  template(0, 'Caminar', 'movement', 'Tarde', 30, 'min', 5),
  template(1, 'Despertar sin posponer', 'sleep', 'Mañana'),
  template(1, 'Sueño reparador', 'sleep', 'Noche', 8, 'horas', 0.5),
  template(1, 'Apagar pantallas temprano', 'sleep', 'Noche'),
  template(2, 'Lectura diaria', 'reading', 'Noche', 20, 'páginas'),
  template(2, 'Enfoque profundo', 'focus', 'Mañana', 25, 'min', 5),
  template(2, 'Estudio constante', 'reading', 'Tarde', 30, 'min', 5),
  template(3, 'Cero azúcar añadido', 'nutrition', 'Noche'),
  template(3, 'Comer fruta', 'nutrition', 'Tarde', 2, 'porciones'),
  template(4, 'Gratitud y calma', 'focus', 'Noche'),
  template(4, 'Orden diario', 'movement', 'Tarde'),
  template(4, 'Meditar', 'focus', 'Mañana', 5, 'min'),
]

function challenge(id, index, ...tips) {
  const habit = templates[index]
  return { id, name: index === 0 ? 'Hidratación constante' : habit.name, habit, tips }
}
export const challenges = [
  challenge('water', 0, 'Deja un vaso junto al desayuno.', 'Distribuye los vasos entre comidas.', 'Prepara tu botella cada noche.'),
  challenge('wake', 3, 'Pon la alarma lejos de la cama.', 'Abre las cortinas al levantarte.', 'Mantén tu horario el fin de semana.'),
  challenge('read', 6, 'Deja el libro a la vista.', 'Divide la lectura en dos bloques.', 'Reserva la misma hora cada día.'),
  challenge('sugar', 9, 'Revisa las etiquetas del desayuno.', 'Prepara meriendas sin azúcar añadido.', 'Planifica tus compras de la semana.'),
  challenge('focus', 7, 'Elige una sola tarea.', 'Silencia las notificaciones.', 'Reserva un bloque fijo en tu agenda.'),
  challenge('stretch', 1, 'Empieza con movimientos suaves.', 'Alterna grupos musculares.', 'Vincula la práctica a tu rutina de mañana.'),
  challenge('sleep', 4, 'Define una hora para acostarte.', 'Reduce la luz por la noche.', 'Repite tu ritual de descanso.'),
  challenge('order', 12, 'Despeja una superficie.', 'Asigna un lugar a cada objeto.', 'Recoge antes de terminar el día.'),
  challenge('calm', 11, 'Recuerda algo agradable.', 'Anota tres cosas que agradeces.', 'Comparte tu gratitud con alguien.'),
  challenge('study', 8, 'Define el tema del día.', 'Practica sin mirar los apuntes.', 'Repasa lo aprendido y prepara mañana.'),
]
