<script setup lang="ts">
import { RadioGroup } from '@ui-sdk/vue/radio'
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

const values = new Map<string, string | number>()

function registerValue(value: string | number) {
  values.set(String(value), value)
}

function unregisterValue(value: string | number) {
  values.delete(String(value))
}

function onValueChange(value: string | null) {
  if (value === null)
    return
  const original = values.get(value) ?? value
  emit('update:modelValue', original)
  emit('change', original)
}

provide(radioKey, {
  value: toRef(props, 'modelValue'),
  type: toRef(props, 'type'),
  registerValue,
  unregisterValue,
})

const classes = computed(() => [
  'ui-radio-group',
  `ui-radio-group-${props.type}`,
  `ui-radio-group-${props.direction}`,
])
</script>

<template>
  <RadioGroup :value="modelValue === undefined ? null : String(modelValue)" :class="classes" @value-change="onValueChange">
    <slot />
  </RadioGroup>
</template>

<style>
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
