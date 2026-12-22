import { Capacitor, registerPlugin } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'
import { dateKey } from '../domain/calendar.js'
import { isPaused, shift } from '../domain/habitSchedule.js'

export const android = Capacitor.getPlatform() === 'android'
export const nativeHabits = registerPlugin('Habits')

export async function allowReminder() {
  if (!android) return false
  const status = await LocalNotifications.checkPermissions()
  return status.display === 'granted' || (await LocalNotifications.requestPermissions()).display === 'granted'
}

export function reminders(habits, today = dateKey()) {
  return habits.filter(h => h.reminder && !isPaused(h)).map(h => ({
    id: h.id, name: h.name, start: h.start, weekdays: h.weekdays, once: h.once,
    weeklyTarget: h.weeklyTarget, reminder: h.reminder, dates: h.dates.filter(key => key >= shift(today, -7)),
  }))
}
