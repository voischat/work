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

const typeClass = computed(() => ({
  radio: 'ui-radio-group-radio',
  button: 'ui-radio-group-button',
} as Record<string, string>)[props.type] ?? 'ui-radio-group-radio')

const directionClass = computed(() => ({
  horizontal: 'ui-radio-group-horizontal',
  vertical: 'ui-radio-group-vertical',
} as Record<string, string>)[props.direction] ?? 'ui-radio-group-horizontal')

const classes = computed(() => [
  'ui-radio-group',
  typeClass.value,
  directionClass.value,
])
</script>

<template>
  <RadioGroup :value="modelValue === undefined ? null : String(modelValue)" :class="classes" @value-change="onValueChange">
    <slot />
  </RadioGroup>
</template>
