import { Capacitor } from '@capacitor/core'
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics'

export function feedback(kind) {
  if (!Capacitor.isNativePlatform()) {
    navigator.vibrate?.(kind === 'set' ? 30 : [60, 40, 80])
    return
  }
  const effect = kind === 'set'
    ? Haptics.impact({ style: ImpactStyle.Light })
    : Haptics.notification({ type: NotificationType.Success })
  effect.catch(() => {})
}
