<script setup lang="ts">
import { computed, provide, shallowRef } from 'vue'
import { stepsKey } from './steps'

const props = withDefaults(defineProps<{
  current?: number
}>(), {
  current: 0,
})

const items = shallowRef<number[]>([])
let nextId = 0

function register() {
  const id = nextId++
  items.value = [...items.value, id]
  return id
}

function unregister(id: number) {
  items.value = items.value.filter(item => item !== id)
}

provide(stepsKey, {
  current: computed(() => props.current),
  items,
  register,
  unregister,
})
</script>

<template>
  <div class="ui-steps">
    <slot />
  </div>
</template>

<style scoped>
.ui-steps {
  display: flex;
}
</style>
