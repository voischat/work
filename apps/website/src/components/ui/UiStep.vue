<script setup lang="ts">
import { computed, inject, onUnmounted } from 'vue'
import { stepsKey } from './steps'

withDefaults(defineProps<{
  title?: string
  description?: string
}>(), {
  title: '',
  description: '',
})

const steps = inject(stepsKey, undefined)
const id = steps?.register()
const index = computed(() => steps
  ? steps.items.value.indexOf(id ?? -1)
  : 0)
const status = computed(() => {
  if (!steps)
    return 'wait'
  const position = index.value + 1
  if (position < steps.current.value)
    return 'finish'
  if (position === steps.current.value)
    return 'process'
  return 'wait'
})
const isLast = computed(() => steps
  ? index.value === steps.items.value.length - 1
  : true)
const statusClass = computed(() => ({
  finish: 'ui-step-finish',
  process: 'ui-step-process',
  wait: 'ui-step-wait',
} as Record<string, string>)[status.value] ?? 'ui-step-wait')

onUnmounted(() => {
  if (steps && id !== undefined)
    steps.unregister(id)
})
</script>

<template>
  <div class="ui-step" :class="[statusClass, isLast && 'ui-step-last']">
    <span class="ui-step-icon">
      <i v-if="status === 'finish'" class="i-carbon-checkmark" />
      <span v-else>{{ index + 1 }}</span>
    </span>
    <div class="ui-step-content">
      <div class="ui-step-title">
        {{ title }}
      </div>
      <div v-if="description" class="ui-step-description">
        {{ description }}
      </div>
    </div>
  </div>
</template>
