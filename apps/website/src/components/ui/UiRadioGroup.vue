<script setup lang="ts">
import { computed, provide, toRef } from 'vue'
import { radioKey } from './radio'

const props = withDefaults(defineProps<{
  modelValue?: string | number
  type?: 'radio' | 'button'
  direction?: 'horizontal' | 'vertical'
}>(), {
  modelValue: undefined,
  type: 'radio',
  direction: 'horizontal',
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number]
  'change': [value: string | number]
}>()

function select(value: string | number) {
  emit('update:modelValue', value)
  emit('change', value)
}

provide(radioKey, {
  value: toRef(props, 'modelValue'),
  type: toRef(props, 'type'),
  select,
})

const classes = computed(() => [
  'ui-radio-group',
  `ui-radio-group-${props.type}`,
  `ui-radio-group-${props.direction}`,
])
</script>

<template>
  <div :class="classes">
    <slot />
  </div>
</template>

<style scoped>
.ui-radio-group {
  display: inline-flex;
}

.ui-radio-group-horizontal {
  flex-direction: row;
  gap: 16px;
}

.ui-radio-group-vertical {
  flex-direction: column;
  gap: 8px;
}

.ui-radio-group-button {
  gap: 0;
  padding: 1.5px;
  background: var(--ui-color-fill-2);
  border-radius: var(--ui-radius-sm);
}
</style>
