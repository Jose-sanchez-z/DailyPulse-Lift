import { onMounted, onUnmounted, ref, shallowRef } from 'vue'
import { loadState, updateState } from '../data/repository.js'

export function useAppState() {
  const state = shallowRef(null)
  const error = ref('')
  const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('dailypulse') : null

  async function refresh() {
    try {
      state.value = await loadState()
    } catch (cause) {
      console.error(cause)
      error.value = 'No se pudo abrir el almacenamiento local. Comprueba que IndexedDB esté habilitado.'
    }
  }

  async function save(change) {
    error.value = ''
    try {
      state.value = await updateState(change)
      channel?.postMessage('changed')
      return true
    } catch (cause) {
      console.error(cause)
      error.value = cause instanceof Error
        ? cause.message
        : 'No se pudo guardar. Intenta de nuevo.'
      return false
    }
  }

  onMounted(() => {
    refresh()
    channel?.addEventListener('message', refresh)
  })
  onUnmounted(() => channel?.close())
  return { state, error, refresh, save }
}
