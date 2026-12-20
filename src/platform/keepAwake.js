import { Capacitor } from '@capacitor/core'
import { KeepAwake } from '@capacitor-community/keep-awake'

// One lease per mounted workout. Browsers release their lock on backgrounding.
export function keepAwake() {
  const native = Capacitor.isNativePlatform()
  let disposed = false
  let lock
  let pending = Promise.resolve()

  function acquire() {
    pending = pending.then(async () => {
      if (disposed || document.hidden || (lock && !lock.released)) return
      if (native) await KeepAwake.keepAwake()
      else lock = await navigator.wakeLock?.request('screen')
    }).catch(() => {}) // Low battery or a permissions policy may prevent a lock.
  }

  document.addEventListener('visibilitychange', acquire)
  acquire()
  return async function allowSleep() {
    disposed = true
    document.removeEventListener('visibilitychange', acquire)
    await pending
    try {
      if (native) await KeepAwake.allowSleep()
      else await lock?.release()
    } catch {
      // The platform may already have released it.
    }
  }
}
