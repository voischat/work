<script setup lang="ts">
import { Carousel, CarouselContent, CarouselViewport } from '@ui-sdk/vue/carousel'

withDefaults(defineProps<{
  autoplay?: boolean
  interval?: number
}>(), {
  autoplay: true,
  interval: 4000,
})
</script>

<template>
  <Carousel
    class="ui-carousel"
    aria-label="Carousel"
    :default-playing="autoplay"
    :interval="interval"
    loop
  >
    <CarouselViewport class="ui-carousel-viewport">
      <CarouselContent class="ui-carousel-content">
        <slot />
      </CarouselContent>
    </CarouselViewport>
  </Carousel>
</template>

<style scoped>
.ui-carousel {
  width: 100%;
  height: 100%;
}

.ui-carousel-viewport {
  width: 100%;
  height: 100%;
  overflow: hidden;
}

.ui-carousel-content {
  height: 100%;
}
</style>
