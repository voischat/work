<script setup lang="ts">
import { Dialog, DialogBackdrop, DialogContent } from '@ui-sdk/vue/dialog'

withDefaults(defineProps<{
  modelValue?: boolean
  src?: string
}>(), {
  modelValue: false,
  src: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

function onOpenChange(open: boolean, details: { cancel: () => void }) {
  if (open)
    return
  emit('update:modelValue', false)
  details.cancel()
}

function close() {
  emit('update:modelValue', false)
}
</script>

<template>
  <Dialog :open="modelValue" @open-change="onOpenChange">
    <DialogBackdrop class="ui-image-preview-mask" />
    <DialogContent
      class="ui-image-preview"
      initial-focus="content"
      aria-label="Image preview"
      @click="close"
    >
      <img class="ui-image-preview-inner" :src="src" alt="">
    </DialogContent>
  </Dialog>
</template>

<style>
.ui-image-preview-mask {
  position: fixed;
  inset: 0;
  background: rgb(29 33 41 / 60%);
  cursor: zoom-out;
}

.ui-image-preview[data-slot='dialog-content'] {
  position: fixed !important;
  inset: 0 !important;
  z-index: var(--ui-z-modal);
  width: fit-content;
  height: fit-content;
  max-width: 90vw;
  max-height: 90vh;
  margin: auto !important;
  padding: 0;
  overflow: visible;
  background: transparent;
  border: 0;
  outline: none;
  cursor: zoom-out;
}

.ui-image-preview-inner {
  display: block;
  max-width: 90vw;
  max-height: 90vh;
  object-fit: contain;
}
</style>
