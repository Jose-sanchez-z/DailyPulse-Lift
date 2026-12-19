import { Capacitor } from '@capacitor/core'
import { LocalNotifications } from '@capacitor/local-notifications'

const REST_ID = 1001
let permissionAsked = false

async function ensurePermission() {
  const current = await LocalNotifications.checkPermissions()
  if (current.display === 'granted') return true
  if (current.display === 'denied' && permissionAsked) return false
  permissionAsked = true
  const requested = await LocalNotifications.requestPermissions()
  return requested.display === 'granted'
}

export async function scheduleRestNotification(endsAt) {
  if (!Capacitor.isNativePlatform()) return
  try {
    if (!(await ensurePermission())) return
    await LocalNotifications.cancel({ notifications: [{ id: REST_ID }] })
    await LocalNotifications.schedule({
      notifications: [{
        id: REST_ID,
        title: 'Descanso terminado',
        body: 'Ya puedes empezar la siguiente serie.',
        schedule: { at: new Date(endsAt) },
        extra: { kind: 'rest' },
      }],
    })
  } catch (error) {
    console.warn('No se pudo programar la notificación de descanso.', error)
  }
}

export async function cancelRestNotification() {
  if (!Capacitor.isNativePlatform()) return
  try {
    await LocalNotifications.cancel({ notifications: [{ id: REST_ID }] })
  } catch (error) {
    console.warn('No se pudo cancelar la notificación de descanso.', error)
  }
}
