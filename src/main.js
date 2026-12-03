import { Capacitor } from '@capacitor/core'
import { createApp } from 'vue'
import App from './app/App.vue'
import './styles/main.css'

createApp(App).mount('#app')

if (import.meta.env.PROD && !Capacitor.isNativePlatform() && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(error => console.warn('No se pudo preparar el uso offline.', error))
  })
}
