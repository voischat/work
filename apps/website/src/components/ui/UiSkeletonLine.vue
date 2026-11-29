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

<style scoped>
.ui-skeleton-line {
  width: 100%;
}

.ui-skeleton-line-bar {
  height: 16px;
  margin-bottom: 12px;
  background: var(--ui-color-fill-2);
  border-radius: var(--ui-radius-sm);
}

.ui-skeleton-line-bar:last-child {
  margin-bottom: 0;
}
</style>
