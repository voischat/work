<script setup lang="ts">
import { Input, InputClear, InputGroup } from '@ui-sdk/vue/input'
import { computed, shallowRef } from 'vue'

const props = withDefaults(defineProps<{
  modelValue?: string | number
  placeholder?: string
  type?: string
  disabled?: boolean
  readonly?: boolean
  clearable?: boolean
  maxlength?: number
  showWordLimit?: boolean
  size?: 'mini' | 'small' | 'medium' | 'large'
  autocomplete?: string
  name?: string
}>(), {
  modelValue: '',
  type: 'text',
  size: 'medium',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'input': [value: string]
  'change': [value: string]
  'clear': []
}>()

const focused = shallowRef(false)

const value = computed(() => props.modelValue == null
  ? ''
  : String(props.modelValue))
const sizeClass = computed(() => ({
  mini: 'ui-input-mini',
  small: 'ui-input-small',
  medium: 'ui-input-medium',
  large: 'ui-input-large',
} as Record<string, string>)[props.size] ?? 'ui-input-medium')
const classes = computed(() => [
  'ui-input',
  sizeClass.value,
  focused.value && 'ui-input-focused',
  props.disabled && 'ui-input-disabled',
])

function onValueChange(next: string, details: { reason: string }) {
  emit('update:modelValue', next)
  emit('input', next)
  if (details.reason === 'clear-press') {
    emit('change', '')
    emit('clear')
  }
}

function onChange(event: Event) {
  emit('change', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <InputGroup
    :class="classes"
    @focusin="focused = true"
    @focusout="focused = false"
  >
    <span v-if="$slots.prefix" class="ui-input-prefix">
      <slot name="prefix" />
    </span>
    <Input
      class="ui-input-inner"
      :value="value"
      :type="type"
      :name="name"
      :placeholder="placeholder"
      :disabled="disabled"
      :readonly="readonly"
      :maxlength="maxlength"
      :autocomplete="autocomplete"
      @value-change="onValueChange"
      @change="onChange"
    />
    <span v-if="showWordLimit && maxlength" class="ui-input-count">
      {{ value.length }}/{{ maxlength }}
    </span>
    <InputClear v-if="clearable" class="ui-input-clear" aria-label="Clear">
      <i class="i-carbon-close-filled" />
    </InputClear>
    <span v-if="$slots.suffix" class="ui-input-suffix">
      <slot name="suffix" />
    </span>
  </InputGroup>
</template>
