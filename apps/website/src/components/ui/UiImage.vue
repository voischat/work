<script setup lang="ts">
import { computed, shallowRef } from 'vue'

const props = withDefaults(defineProps<{
  src?: string
  width?: number | string
  height?: number | string
  preview?: boolean
}>(), {
  preview: true,
})

const visible = shallowRef(false)

function toSize(value?: number | string) {
  if (value == null)
    return undefined
  return typeof value === 'number' || /^\d+$/.test(value)
    ? `${value}px`
    : value
}

const imgStyle = computed(() => ({
  width: toSize(props.width) ?? '100%',
  height: toSize(props.height) ?? '100%',
}))
</script>

<template>
  <span class="ui-image">
    <img class="ui-image-inner" :style="imgStyle" :src="src" alt="" @click="preview && (visible = true)">
    <Teleport to="body">
      <div v-if="preview && visible" class="ui-image-preview" @click="visible = false">
        <img class="ui-image-preview-inner" :src="src" alt="">
      </div>
    </Teleport>
  </span>
</template>

<style scoped>
.ui-image {
  display: inline-flex;
  overflow: hidden;
  vertical-align: middle;
}

.ui-image-inner {
  object-fit: cover;
  cursor: pointer;
}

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
