<script setup lang="ts">
defineProps<{
  modelValue?: boolean
  src?: string
}>()

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()
</script>

<template>
  <Teleport to="body">
    <div v-if="modelValue" class="ui-image-preview" @click="emit('update:modelValue', false)">
      <img class="ui-image-preview-inner" :src="src" alt="">
    </div>
  </Teleport>
</template>

<style scoped>
.ui-image-preview {
  position: fixed;
  inset: 0;
  z-index: 2500;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgb(29 33 41 / 60%);
  cursor: zoom-out;
}

.ui-image-preview-inner {
  max-width: 90vw;
  max-height: 90vh;
  object-fit: contain;
}
</style>
