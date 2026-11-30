<script setup lang="ts">
import type { ToastType } from './toast'
import { Toast, ToastDescription, ToastRegion, ToastTitle } from '@ui-sdk/vue/toast'
import { toast, toaster } from './toast'

const iconClass: Record<ToastType, string> = {
  success: 'i-carbon-checkmark-filled',
  error: 'i-carbon-close-filled',
  warning: 'i-carbon-warning-filled',
  info: 'i-carbon-information-filled',
}

const typeClass: Record<ToastType, string> = {
  success: 'ui-toast-success',
  error: 'ui-toast-error',
  warning: 'ui-toast-warning',
  info: 'ui-toast-info',
}

function iconFor(type: string) {
  return iconClass[type as ToastType] ?? iconClass.info
}

function typeClassFor(type: string) {
  return typeClass[type as ToastType] ?? typeClass.info
}
</script>

<template>
  <ToastRegion
    v-slot="{ toast: item }"
    :toaster="toaster"
    side="top"
    align="center"
    :max-visible="5"
    expanded
    class="ui-toast-region"
  >
    <Toast
      class="ui-toast" :class="typeClassFor(item.type)"
      @click="toast.dismiss(item.id)"
    >
      <span class="ui-toast-icon" :class="iconFor(item.type)" />
      <div class="ui-toast-body">
        <ToastTitle v-if="item.title" class="ui-toast-title" />
        <ToastDescription v-if="item.description" class="ui-toast-content" />
      </div>
    </Toast>
  </ToastRegion>
</template>
