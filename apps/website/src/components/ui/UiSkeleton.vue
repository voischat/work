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

<style scoped>
.ui-skeleton {
  width: 100%;
}

.ui-skeleton-animation :deep(.ui-skeleton-line-bar) {
  animation: ui-skeleton-pulse 1.4s ease-in-out infinite;
}

@keyframes ui-skeleton-pulse {
  0%,
  100% {
    opacity: 1;
  }

  50% {
    opacity: 0.4;
  }
}
</style>
