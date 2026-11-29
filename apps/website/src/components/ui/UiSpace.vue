<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  size?: number | 'mini' | 'small' | 'medium' | 'large'
  direction?: 'horizontal' | 'vertical'
  align?: 'start' | 'center' | 'end' | 'baseline' | 'stretch'
  wrap?: boolean
}>(), {
  size: 'small',
  direction: 'horizontal',
  wrap: false,
})

const sizes = {
  mini: 4,
  small: 8,
  medium: 16,
  large: 24,
}

const gap = computed(() => {
  if (typeof props.size === 'number')
    return `${props.size}px`
  return `${sizes[props.size] ?? sizes.small}px`
})

const alignMap = {
  start: 'flex-start',
  center: 'center',
  end: 'flex-end',
  baseline: 'baseline',
  stretch: 'stretch',
}

const effectiveAlign = computed(() => props.align ?? (props.direction === 'vertical'
  ? 'stretch'
  : 'center'))

const classes = computed(() => [
  'ui-space',
  `ui-space-${props.direction}`,
  props.wrap && 'ui-space-wrap',
])

const style = computed(() => ({
  gap: gap.value,
  alignItems: alignMap[effectiveAlign.value],
}))
</script>

<template>
  <div :class="classes" :style="style">
    <slot />
  </div>
</template>

<style scoped>
.ui-space {
  display: flex;
}

.ui-space > :slotted(*) {
  flex: none;
}

.ui-space-vertical {
  flex-direction: column;
}

.ui-space-wrap {
  flex-wrap: wrap;
}

@media (max-width: 767.98px) {
  .ui-space-horizontal {
    flex-wrap: wrap;
  }

  .ui-space-horizontal > :slotted(*) {
    flex: 0 1 auto;
  }
}
</style>
