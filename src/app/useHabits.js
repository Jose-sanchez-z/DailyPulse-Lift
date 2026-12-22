import { watch, onUnmounted } from 'vue'
import { dateKey } from '../domain/calendar.js'
import { toggleHabit, addHabitAmount } from '../domain/habits.js'
import { editHabit, habitFields, scheduled, ruleAt, togglePause } from '../domain/habitSchedule.js'
import { achievements } from '../domain/habitStatistics.js'
import { makeHabit } from '../data/seed.js'
import { android, nativeHabits, reminders } from '../platform/habitNotifications.js'

export function useHabits(state, save, calendar, error) {
  function change(operation) {
    return save(next => {
      operation(next.habits)
      const { earned } = achievements(next.habits)
      next.medals = [...new Set([...next.medals, ...earned])]
    })
  }

  function saveHabit(id, fields, day) {
    return change(habits => {
      if (!id) {
        const start = fields.once || day
        habits.push(makeHabit(fields.name, fields.icon, fields.goal, { ...habitFields({}, start), ...fields }))
      } else {
        const h = habits.find(item => item.id === id)
        if (!h) throw new Error('El hábito ya no existe.')
        editHabit(h, fields)
        if (h.once && h.once < h.start) h.start = h.once
      }
    })
  }

  function act(id, day, action, value) {
    return change(habits => {
      const index = habits.findIndex(item => item.id === id)
      const h = habits[index]
      if (!h) throw new Error('El hábito ya no existe.')
      if (action === 'delete') return habits.splice(index, 1)
      if (action === 'pause') return togglePause(h)
      if (day < h.start && !h.challenge) h.start = day
      if (action === 'toggle') toggleHabit(h, day)
      if (action === 'add') addHabitAmount(h, day, value)
      if (action === 'note') {
        h.notes = h.notes.filter(n => n.date !== day)
        if (value) h.notes.push({ date: day, text: value })
      }
      if (action === 'focus') {
        h.focus.push({ date: day, seconds: value.seconds })
        if (value.add) {
          if (ruleAt(h, day).dailyTarget) addHabitAmount(h, day, value.amount)
          else if (!h.dates.includes(day)) toggleHabit(h, day)
        }
      }
    })
  }

  let queue = Promise.resolve()
  let lastRules
  function sync() {
    if (!state.value || !android) return
    queue = queue.then(async () => {
      const { actions } = await nativeHabits.pending()
      if (actions.length && !await change(habits => {
        for (const { id, day } of actions) {
          const h = habits.find(item => item.id === id)
          if (h && scheduled(h, day) && !h.dates.includes(day)) toggleHabit(h, day)
        }
      })) return
      const rules = reminders(state.value.habits)
      const signature = JSON.stringify(rules)
      if (actions.length || signature !== lastRules) {
        await nativeHabits.sync({ rules, ack: actions.map(a => a.token) })
        lastRules = signature
      }
    }).catch(() => { error.value = 'No se pudieron sincronizar los recordatorios de hábitos.' })
  }
  if (android) {
    watch([state, calendar], sync)
    const resume = () => { if (!document.hidden) sync() }
    document.addEventListener('visibilitychange', resume)
    // The notification shade can leave the WebView visible during a quick action.
    const poll = setInterval(() => {
      if (state.value?.habits.some(h => h.reminder)) resume()
    }, 15000)
    onUnmounted(() => {
      clearInterval(poll)
      document.removeEventListener('visibilitychange', resume)
    })
  }
  return { saveHabit, act }
}
