<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'

const props = withDefaults(defineProps<{
  src?: string
  width?: number | string
  height?: number | string
  preview?: boolean
}>(), {
  preview: true,
})

const visible = shallowRef(false)
const failed = shallowRef(false)

watch(() => props.src, () => {
  failed.value = false
})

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
    <img v-if="src && !failed" class="ui-image-inner" :style="imgStyle" :src="src" alt="" @click="preview && (visible = true)" @error="failed = true">
    <span v-else class="ui-image-fallback inline-flex h-full w-full items-center justify-center bg-[var(--ui-color-fill-2)] text-[var(--ui-color-text-3)]">
      <i class="i-carbon-image" />
    </span>
    <Teleport to="body">
      <div v-if="preview && visible" class="ui-image-preview ui-image-modal" @click="visible = false">
        <img class="ui-image-preview-inner" :src="src" alt="">
      </div>
    </Teleport>
  </span>
</template>
