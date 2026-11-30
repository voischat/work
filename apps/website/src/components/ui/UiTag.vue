<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  color?: string
  size?: 'small' | 'medium' | 'large'
  shape?: 'square' | 'round'
}>(), {
  color: 'gray',
  size: 'medium',
  shape: 'square',
})

const toneClass = computed(() => ({
  gray: 'ui-tag-gray',
  green: 'ui-tag-green',
  blue: 'ui-tag-blue',
  arcoblue: 'ui-tag-arcoblue',
  red: 'ui-tag-red',
  orange: 'ui-tag-orange',
  orangered: 'ui-tag-orangered',
  magenta: 'ui-tag-magenta',
  purple: 'ui-tag-purple',
} as Record<string, string>)[props.color] ?? 'ui-tag-gray')

const sizeClass = computed(() => ({
  small: 'ui-tag-small',
  medium: '',
  large: 'ui-tag-large',
} as Record<string, string>)[props.size] ?? '')

const shapeClass = computed(() => props.shape === 'round'
  ? 'ui-tag-round'
  : '')
</script>

<template>
  <span class="ui-tag" :class="[toneClass, sizeClass, shapeClass]">
    <slot />
  </span>
</template>
