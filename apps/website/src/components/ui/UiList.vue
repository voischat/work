<script setup lang="ts">
withDefaults(defineProps<{
  bordered?: boolean
  size?: 'small' | 'medium' | 'large'
}>(), {
  bordered: false,
  size: 'medium',
})
</script>

<template>
  <div class="ui-list" :class="[size === 'small' ? 'ui-list-small' : size === 'large' ? 'ui-list-large' : 'ui-list-medium', bordered && 'ui-list-bordered']">
    <slot />
  </div>
</template>
