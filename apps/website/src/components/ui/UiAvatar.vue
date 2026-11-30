<script setup lang="ts">
import { Avatar, AvatarFallback, AvatarImage } from '@ui-sdk/vue/avatar'
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  src?: string
  alt?: string
  size?: number | 'mini' | 'small' | 'medium' | 'large'
}>(), {
  src: '',
  alt: '',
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
  <Avatar class="ui-avatar" :style="style">
    <AvatarImage v-if="src" class="ui-avatar-image" :src="src" :alt="alt" />
    <AvatarFallback class="ui-avatar-fallback">
      <slot />
    </AvatarFallback>
  </Avatar>
</template>
