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
const classes = computed(() => [
  'ui-input',
  `ui-input-${props.size}`,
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

<style>
.ui-input {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  height: 32px;
  padding: 0 12px;
  color: var(--ui-color-text-1);
  background: var(--ui-color-fill-2);
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  transition: background-color 0.1s cubic-bezier(0, 0, 1, 1), border-color 0.1s cubic-bezier(0, 0, 1, 1);
}

.ui-input:hover:not(.ui-input-disabled) {
  background: var(--ui-color-fill-3);
}

.ui-input-focused,
.ui-input:focus-within {
  background: var(--ui-color-bg-2);
  border-color: var(--ui-color-primary);
}

.ui-input-disabled {
  color: var(--ui-color-text-4);
  background: var(--ui-color-fill-2);
  cursor: not-allowed;
}

.ui-input-mini {
  height: 24px;
  padding: 0 8px;
}

.ui-input-small {
  height: 28px;
}

.ui-input-large {
  height: 36px;
  padding: 0 16px;
}

.ui-input-inner {
  flex: 1;
  min-width: 0;
  height: 100%;
  padding: 4px 0;
  color: inherit;
  font-family: inherit;
  font-size: 14px;
  line-height: 1.5715;
  background: none;
  border: 0;
  outline: none;
}

.ui-input-inner::placeholder {
  color: var(--ui-color-text-3);
}

.ui-input-disabled .ui-input-inner {
  color: var(--ui-color-text-4);
  cursor: not-allowed;
}

.ui-input-prefix,
.ui-input-suffix {
  display: inline-flex;
  flex: none;
  align-items: center;
  white-space: nowrap;
  user-select: none;
}

.ui-input-prefix {
  padding-right: 12px;
  color: var(--ui-color-text-2);
}

.ui-input-suffix {
  padding-left: 12px;
  color: var(--ui-color-text-2);
}

.ui-input-count {
  flex: none;
  padding-left: 8px;
  color: var(--ui-color-text-3);
  font-size: 12px;
  white-space: nowrap;
}

.ui-input-clear {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  padding: 0;
  margin-left: 8px;
  color: var(--ui-color-text-3);
  font-size: 12px;
  background: none;
  border: 0;
  cursor: pointer;
  visibility: hidden;
}

.ui-input:hover .ui-input-clear,
.ui-input:focus-within .ui-input-clear {
  visibility: visible;
}

@media (max-width: 767.98px) {
  .ui-input {
    height: 36px;
  }
}
</style>
