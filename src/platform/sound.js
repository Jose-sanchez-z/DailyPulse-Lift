let context

export function beep(frequency = 880, duration = 0.12) {
  try {
    const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext
    if (!AudioContextClass) return
    context ??= new AudioContextClass()
    if (context.state === 'suspended') context.resume().catch(() => {})
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = 'sine'
    oscillator.frequency.value = frequency
    gain.gain.value = 0.05
    oscillator.connect(gain)
    gain.connect(context.destination)
    oscillator.start()
    oscillator.stop(context.currentTime + duration)
  } catch {
    // Audio is optional; timers keep working silently.
  }
}
