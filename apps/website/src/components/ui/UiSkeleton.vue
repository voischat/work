<script setup lang="ts">
withDefaults(defineProps<{
  animation?: boolean
}>(), {
  animation: false,
})
</script>

<template>
  <div class="ui-skeleton" :class="[animation && 'ui-skeleton-animation']">
    <slot />
  </div>
</template>
