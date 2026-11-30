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
