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
      class="ui-image-preview ui-image-preview-dialog"
      initial-focus="content"
      aria-label="Image preview"
      @click="close"
    >
      <img class="ui-image-preview-inner" :src="src" alt="">
    </DialogContent>
  </Dialog>
</template>
