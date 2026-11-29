<script setup lang="ts">
import { computed, inject, onUnmounted } from 'vue'
import { carouselKey } from './carousel'

const carousel = inject(carouselKey, undefined)
const id = carousel?.register()
const active = computed(() => {
  if (!carousel || id === undefined)
    return true
  return carousel.active.value === carousel.indexOf(id)
})

onUnmounted(() => {
  if (carousel && id !== undefined)
    carousel.unregister(id)
})
</script>

<template>
  <div v-if="active" class="ui-carousel-item">
    <slot />
  </div>
</template>

<style scoped>
.ui-carousel-item {
  width: 100%;
  height: 100%;
  animation: ui-carousel-fade 0.4s ease;
}

@keyframes ui-carousel-fade {
  from {
    opacity: 0;
  }

  to {
    opacity: 1;
  }
}
</style>
