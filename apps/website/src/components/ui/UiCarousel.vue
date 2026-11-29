<script setup lang="ts">
import { onUnmounted, provide, shallowRef } from 'vue'
import { carouselKey } from './carousel'

const props = withDefaults(defineProps<{
  autoplay?: boolean
  interval?: number
}>(), {
  autoplay: true,
  interval: 4000,
})

const items = shallowRef<number[]>([])
const active = shallowRef(0)
let nextId = 0

function register() {
  const id = nextId++
  items.value = [...items.value, id]
  return id
}

function unregister(id: number) {
  items.value = items.value.filter(item => item !== id)
  if (active.value >= items.value.length)
    active.value = 0
}

let timer: ReturnType<typeof setInterval> | undefined

if (props.autoplay) {
  timer = setInterval(() => {
    if (items.value.length > 1)
      active.value = (active.value + 1) % items.value.length
  }, props.interval)
}

onUnmounted(() => {
  if (timer)
    clearInterval(timer)
})

provide(carouselKey, {
  active,
  register,
  unregister,
  indexOf: (id: number) => items.value.indexOf(id),
})
</script>

<template>
  <div class="ui-carousel">
    <slot />
  </div>
</template>

<style scoped>
.ui-carousel {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}
</style>
