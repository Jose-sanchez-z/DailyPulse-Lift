import { android, nativeHabits } from './habitNotifications.js'

let context
export function sound(mode) {
  if (android) return nativeHabits.sound({ mode })
  context?.close()
  context = null
  if (mode === 'silent') return
  context = new AudioContext()
  const buffer = context.createBuffer(1, context.sampleRate * 6, context.sampleRate)
  const samples = buffer.getChannelData(0)
  let brown = 0
  for (let i = 0; i < samples.length; i++) {
    const white = Math.random() * 2 - 1
    brown = brown * 0.985 + white * 0.12
    samples[i] = mode === 'white' ? white * 0.07 : brown * 0.16
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  source.connect(context.destination)
  source.start()
}
