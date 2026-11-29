<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  title: string
  value: string | number
  showGroupSeparator?: boolean
}>(), {
  showGroupSeparator: false,
})

const formatted = computed(() => {
  const value = props.value
  if (!props.showGroupSeparator || typeof value !== 'number')
    return String(value)
  return value.toLocaleString()
})
</script>

<template>
  <div class="ui-statistic">
    <div class="ui-statistic-title">
      {{ title }}
    </div>
    <div class="ui-statistic-value">
      {{ formatted }}
    </div>
  </div>
</template>

<style scoped>
.ui-statistic {
  display: inline-block;
  color: var(--ui-color-text-2);
  line-height: 1.5715;
}

.ui-statistic-title {
  margin-bottom: 8px;
  color: var(--ui-color-text-2);
  font-size: 14px;
}

.ui-statistic-value {
  color: var(--ui-color-text-1);
  font-size: 26px;
  font-weight: 500;
  white-space: nowrap;
}
</style>
