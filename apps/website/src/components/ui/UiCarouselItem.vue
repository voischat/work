<script setup lang="ts">
import { CarouselItem } from '@ui-sdk/vue/carousel'
</script>

<template>
  <CarouselItem class="ui-carousel-item">
    <slot />
  </CarouselItem>
</template>

<style scoped>
.ui-carousel-item {
  flex: none;
  width: 100%;
  height: 100%;
}
</style>
