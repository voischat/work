<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  src?: string
  size?: number | 'mini' | 'small' | 'medium' | 'large'
}>(), {
  size: 'medium',
})

const sizes = {
  mini: 24,
  small: 32,
  medium: 40,
  large: 64,
}

const sizePx = computed(() => typeof props.size === 'number'
  ? props.size
  : sizes[props.size] ?? sizes.medium)
const style = computed(() => ({
  width: `${sizePx.value}px`,
  height: `${sizePx.value}px`,
  fontSize: `${Math.max(12, Math.round(sizePx.value / 2))}px`,
}))
</script>

<template>
  <span class="ui-avatar" :style="style">
    <img v-if="src" class="ui-avatar-image" :src="src" alt="">
    <slot v-else />
  </span>
</template>

<style scoped>
.ui-avatar {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: #fff;
  line-height: 1;
  background: var(--ui-color-fill-4);
  border-radius: var(--ui-radius-circle);
}

.ui-avatar-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
