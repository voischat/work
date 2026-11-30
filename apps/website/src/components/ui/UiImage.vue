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
      <div v-if="preview && visible" class="ui-image-preview ui-image-modal" @click="visible = false">
        <img class="ui-image-preview-inner" :src="src" alt="">
      </div>
    </Teleport>
  </span>
</template>
