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
  const size = typeof props.tipSize === 'number' ? `${props.tipSize}px` : props.tipSize
  return { width: size, height: size, borderWidth: '2px' }
})
</script>

<template>
  <div v-if="!$slots.default" class="ui-spin" :class="{ 'ui-spin-standalone': true }">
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

<style scoped>
.ui-spin {
  display: inline-block;
}

.ui-spin-standalone {
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.ui-spin-loading {
  position: relative;
  display: block;
  user-select: none;
}

.ui-spin-children {
  min-height: inherit;
}

.ui-spin-mask {
  position: absolute;
  inset: 0;
  z-index: 11;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  background: rgb(255 255 255 / 70%);
}

.ui-spin-indicator {
  display: inline-block;
  width: 20px;
  height: 20px;
  border: 2px solid var(--ui-color-primary);
  border-right-color: transparent;
  border-radius: var(--ui-radius-circle);
  animation: ui-spin-rotate 0.8s linear infinite;
}

.ui-spin-tip {
  color: var(--ui-color-primary);
  font-size: 14px;
  font-weight: 500;
}

@keyframes ui-spin-rotate {
  to {
    transform: rotate(360deg);
  }
}
</style>
