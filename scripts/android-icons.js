import { installHabits } from './integrate-android-habits.js'
import { cp } from 'node:fs/promises'

// Capacitor creates the Android project from its template on every CI build.
if (process.env.CAPACITOR_PLATFORM_NAME === 'android') {
  await cp('resources/android-icons', 'android/app/src/main/res', { recursive: true })
  await installHabits()
}
