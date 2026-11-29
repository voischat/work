<script setup lang="ts">
import type { UiModalProps } from './modal'
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogTitle } from '@ui-sdk/vue/dialog'
import { computed } from 'vue'

const props = withDefaults(defineProps<UiModalProps>(), {
  modelValue: false,
  title: '',
  footer: true,
  width: 520,
  maskClosable: true,
  escToClose: true,
  closable: true,
  bodyStyle: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'cancel': []
}>()

const widthStyle = computed(() => {
  if (typeof props.width === 'number')
    return `${props.width}px`
  return /^\d+$/.test(props.width)
    ? `${props.width}px`
    : props.width
})

function onOpenChange(open: boolean, details: { reason: string, cancel: () => void }) {
  if (open)
    return
  if (details.reason === 'escape-key' && !props.escToClose)
    return details.cancel()
  if (details.reason === 'outside-press' && !props.maskClosable)
    return details.cancel()
  emit('update:modelValue', false)
  emit('cancel')
}
</script>

<template>
  <Dialog :open="modelValue" @open-change="onOpenChange">
    <DialogBackdrop class="ui-modal-mask" />
    <DialogContent
      class="ui-modal"
      :style="{ width: widthStyle }"
      :aria-label="title || undefined"
      initial-focus="content"
    >
      <div v-if="title || closable" class="ui-modal-header">
        <DialogTitle v-if="title" class="ui-modal-title">
          {{ title }}
        </DialogTitle>
        <span v-else class="ui-modal-title" aria-hidden="true" />
        <DialogClose v-if="closable" class="ui-modal-close" aria-label="Close">
          <i class="i-carbon-close" />
        </DialogClose>
      </div>
      <div class="ui-modal-body" :style="bodyStyle">
        <slot />
      </div>
      <div v-if="footer !== false && $slots.footer" class="ui-modal-footer">
        <slot name="footer" />
      </div>
    </DialogContent>
  </Dialog>
</template>

<style scoped>
.ui-modal-mask {
  position: fixed;
  inset: 0;
  z-index: calc(var(--ui-z-modal) - 1);
  background: rgb(29 33 41 / 60%);
  transition: opacity 0.2s ease;
}

.ui-modal-mask[data-starting-style],
.ui-modal-mask[data-ending-style] {
  opacity: 0;
}

.ui-modal[data-slot='dialog-content'] {
  position: fixed !important;
  inset: 0 !important;
  z-index: var(--ui-z-modal);
  display: flex;
  flex-direction: column;
  width: 520px;
  max-width: calc(100vw - 32px);
  height: fit-content;
  max-height: calc(100dvh - 40px);
  margin: auto !important;
  padding: 0;
  overflow: hidden;
  color: var(--ui-color-text-1);
  line-height: 1.5715;
  text-align: left;
  white-space: initial;
  background: var(--ui-color-bg-3);
  border: 0;
  border-radius: var(--ui-radius-md);
  outline: none;
  box-shadow: 0 8px 32px rgb(0 0 0 / 12%);
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.ui-modal[data-starting-style],
.ui-modal[data-ending-style] {
  opacity: 0;
  transform: translateY(-12px);
}

.ui-modal-header {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 48px;
  padding: 0 20px;
  border-bottom: 1px solid var(--ui-color-border-2);
}

.ui-modal-title {
  overflow: hidden;
  font-size: 16px;
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-modal-close {
  position: absolute;
  right: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  color: var(--ui-color-text-1);
  font-size: 12px;
  background: none;
  border: 0;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-modal-close:hover {
  background: var(--ui-color-fill-2);
}

.ui-modal-body {
  flex: 1;
  min-height: 0;
  padding: 24px 20px;
  overflow: auto;
  overscroll-behavior: contain;
  color: var(--ui-color-text-1);
  font-size: 14px;
}

.ui-modal-footer {
  box-sizing: border-box;
  padding: 16px 20px;
  text-align: right;
  border-top: 1px solid var(--ui-color-border-2);
}

@media (max-width: 767.98px) {
  .ui-modal[data-slot='dialog-content'] {
    width: 100% !important;
    max-width: none;
    max-height: none;
    height: 100dvh;
    margin: 0 !important;
    border-radius: 0;
  }

  .ui-modal-header {
    height: 52px;
  }

  .ui-modal-body {
    flex: 1;
    padding: 16px;
  }

  .ui-modal-footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  }

  .ui-modal-close {
    width: 36px;
    height: 36px;
    font-size: 16px;
  }
}
</style>
