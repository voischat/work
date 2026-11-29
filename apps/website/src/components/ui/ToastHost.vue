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

function iconFor(type: string) {
  return iconClass[type as ToastType] ?? iconClass.info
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
      class="ui-toast" :class="`ui-toast-${item.type}`"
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

<style scoped>
.ui-toast-region {
  top: calc(40px + env(safe-area-inset-top));
  width: 356px;
  max-width: calc(100vw - 24px);
  height: calc(var(--toast-stack-height, 0px) + (var(--toast-count, 1) - 1) * 8px);
  overflow: visible;
}

.ui-toast {
  position: absolute;
  inset-inline: 0;
  top: 0;
  z-index: calc(100 - var(--toast-index));
  display: flex;
  gap: 8px;
  align-items: center;
  box-sizing: border-box;
  height: var(--toast-height);
  min-height: 43px;
  padding: 10px 16px;
  color: var(--ui-color-text-1);
  font-size: var(--ui-font-size);
  line-height: var(--ui-line-height);
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-sm);
  box-shadow: var(--ui-shadow-popup);
  cursor: pointer;
  user-select: none;
  translate: 0 calc(var(--toast-offset, 0px) + var(--toast-index) * 8px + var(--toast-swipe-y, 0px));
  transition: opacity 0.2s ease, translate 0.2s ease;
}

.ui-toast[data-starting-style],
.ui-toast[data-ending-style] {
  opacity: 0;
}

.ui-toast-icon {
  flex: none;
  width: 20px;
  height: 20px;
}

.ui-toast-body {
  display: flex;
  flex-direction: column;
}

.ui-toast-title {
  font-weight: 600;
}

.ui-toast-success .ui-toast-icon {
  color: var(--ui-color-success);
}

.ui-toast-error .ui-toast-icon {
  color: var(--ui-color-danger);
}

.ui-toast-warning .ui-toast-icon {
  color: var(--ui-color-warning);
}

.ui-toast-info .ui-toast-icon {
  color: var(--ui-color-primary);
}

@media (max-width: 767.98px) {
  .ui-toast-region {
    top: calc(16px + env(safe-area-inset-top));
    width: calc(100vw - 24px);
  }

  .ui-toast {
    min-height: 44px;
  }
}
</style>
