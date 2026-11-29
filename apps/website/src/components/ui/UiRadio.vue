<script setup lang="ts">
import { Radio, RadioIndicator } from '@ui-sdk/vue/radio'
import { computed, inject, onUnmounted } from 'vue'
import { radioKey } from './radio'

const props = withDefaults(defineProps<{
  value: string | number
  disabled?: boolean
}>(), {
  disabled: false,
})

const radio = inject(radioKey, undefined)
const checked = computed(() => radio?.value.value === props.value)
const isButton = computed(() => radio?.type.value === 'button')

radio?.registerValue(props.value)
onUnmounted(() => radio?.unregisterValue(props.value))
</script>

<template>
  <Radio
    :value="String(value)"
    :disabled="disabled"
    class="ui-radio" :class="[
      isButton && 'ui-radio-button',
      checked && 'ui-radio-checked',
      disabled && 'ui-radio-disabled',
    ]"
  >
    <RadioIndicator
      v-if="!isButton"
      keep-mounted
      class="ui-radio-icon" :class="[checked && 'ui-radio-icon-checked']"
    />
    <span :class="isButton ? 'ui-radio-button-content' : 'ui-radio-label'">
      <slot />
    </span>
  </Radio>
</template>

<style>
.ui-radio {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding-left: 5px;
  font-size: 14px;
  cursor: pointer;
}

.ui-radio > input {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
  opacity: 0;
}

.ui-radio-icon {
  position: relative;
  display: block;
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  border: 2px solid var(--ui-color-fill-3);
  border-radius: var(--ui-radius-circle);
}

.ui-radio-icon::after {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 6px;
  height: 6px;
  background: #fff;
  border-radius: var(--ui-radius-circle);
  transform: translate(-50%, -50%) scale(0);
  content: '';
}

.ui-radio-icon-checked {
  background: var(--ui-color-primary);
  border-color: var(--ui-color-primary);
}

.ui-radio-icon-checked::after {
  transform: translate(-50%, -50%) scale(1);
}

.ui-radio-label {
  margin-left: 8px;
  color: var(--ui-color-text-1);
  line-height: 22px;
}

.ui-radio-button {
  display: inline-block;
  margin: 1.5px;
  padding-left: 0;
  line-height: 26px;
}

.ui-radio-button + .ui-radio-button::before {
  position: absolute;
  top: 50%;
  left: -2px;
  width: 1px;
  height: 14px;
  background: var(--ui-color-border-3);
  transform: translateY(-50%);
  content: '';
}

.ui-radio-button:hover::before,
.ui-radio-button:hover + .ui-radio-button::before,
.ui-radio-button.ui-radio-checked::before,
.ui-radio-button.ui-radio-checked + .ui-radio-button::before {
  opacity: 0;
}

.ui-radio-button:hover {
  color: var(--ui-color-text-1);
  background: var(--ui-color-bg-1);
  border-radius: var(--ui-radius-sm);
}

.ui-radio-button.ui-radio-checked {
  color: var(--ui-color-primary);
  background: var(--ui-color-bg-1);
  border-radius: var(--ui-radius-sm);
}

.ui-radio-button-content {
  display: block;
  padding: 0 12px;
}

.ui-radio-disabled {
  color: var(--ui-color-text-4);
  cursor: not-allowed;
}

.ui-radio-disabled .ui-radio-label {
  color: var(--ui-color-text-4);
}

.ui-radio-disabled .ui-radio-icon {
  background: var(--ui-color-fill-2);
  border-color: var(--ui-color-fill-3);
}

.ui-radio-button.ui-radio-disabled {
  color: var(--ui-color-text-4);
  background: transparent;
}
</style>
