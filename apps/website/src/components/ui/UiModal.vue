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
