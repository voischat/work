<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  status?: string
  subtitle?: string
}>(), {
  status: '404',
  subtitle: undefined,
})

const icon = computed(() => {
  if (props.status === '403')
    return 'i-carbon-locked'
  if (props.status === '500' || props.status === 'error')
    return 'i-carbon-warning-alt'
  if (props.status === 'success')
    return 'i-carbon-checkmark-outline'
  return 'i-carbon-compass'
})
</script>

<template>
  <div class="ui-result">
    <div class="ui-result-icon">
      <i :class="icon" />
    </div>
    <div v-if="subtitle" class="ui-result-subtitle">
      {{ subtitle }}
    </div>
    <div v-if="$slots.default" class="ui-result-extra">
      <slot />
    </div>
  </div>
</template>
