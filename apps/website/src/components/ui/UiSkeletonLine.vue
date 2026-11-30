<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  rows?: number
  widths?: Array<number | string>
}>(), {
  rows: 3,
  widths: () => [],
})

const items = computed(() => {
  const widths = props.widths
  return Array.from({ length: props.rows }, (_, index) => {
    const width = widths[index] ?? widths[widths.length - 1] ?? '100%'
    return typeof width === 'number'
      ? `${width}px`
      : width
  })
})
</script>

<template>
  <div class="ui-skeleton-line">
    <div v-for="(width, index) in items" :key="index" class="ui-skeleton-line-bar" :style="{ width }" />
  </div>
</template>
