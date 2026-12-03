<script setup>
import { inject, onMounted, ref } from 'vue'
import { X } from 'lucide-vue-next'

defineProps({ title: { type: String, required: true } })
const emit = defineEmits(['close'])
const dialog = ref()
const error = inject('app-error')

onMounted(() => dialog.value.showModal())
</script>

<template>
  <dialog ref="dialog" class="dialog" aria-labelledby="dialog-title" @cancel.prevent="emit('close')">
    <header class="dialog-heading">
      <h2 id="dialog-title">{{ title }}</h2>
      <button class="icon-button" aria-label="Cerrar" @click="emit('close')"><X :size="20" /></button>
    </header>
    <p v-if="error" class="notice error" role="alert">{{ error }}</p>
    <slot />
  </dialog>
</template>
