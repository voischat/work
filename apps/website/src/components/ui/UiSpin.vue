<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  loading?: boolean
  tip?: string
  tipSize?: number | string
}>(), {
  loading: true,
})

const spinnerStyle = computed(() => {
  if (props.tipSize == null)
    return undefined
  const size = typeof props.tipSize === 'number'
    ? `${props.tipSize}px`
    : props.tipSize
  return { width: size, height: size, borderWidth: '2px' }
})
</script>

<template>
  <div v-if="!$slots.default" class="ui-spin ui-spin-standalone">
    <span class="ui-spin-indicator" :style="spinnerStyle" />
    <span v-if="tip" class="ui-spin-tip">{{ tip }}</span>
  </div>
  <div v-else class="ui-spin" :class="{ 'ui-spin-loading': loading }">
    <div class="ui-spin-children">
      <slot />
    </div>
    <div v-if="loading" class="ui-spin-mask">
      <span class="ui-spin-indicator" :style="spinnerStyle" />
      <span v-if="tip" class="ui-spin-tip">{{ tip }}</span>
    </div>
  </div>
</template>
