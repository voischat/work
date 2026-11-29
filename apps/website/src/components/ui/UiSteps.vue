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

@media (max-width: 767.98px) {
  .ui-steps {
    flex-direction: column;
    gap: 16px;
    width: 100% !important;
  }
}
</style>
