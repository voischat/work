<script setup lang="ts">
import { Checkbox, CheckboxIndicator } from '@ui-sdk/vue/checkbox'
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  modelValue?: boolean
  indeterminate?: boolean
  disabled?: boolean
}>(), {
  modelValue: false,
  indeterminate: false,
  disabled: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'change': [value: boolean]
}>()

const checked = computed(() => Boolean(props.modelValue))
const checkedState = computed(() => props.indeterminate ? 'indeterminate' : checked.value)

function onCheckedChange(next: boolean | 'indeterminate', details: { cancel: () => void }) {
  details.cancel()
  const value = next === true
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<template>
  <Checkbox
    :checked="checkedState"
    :disabled="disabled"
    class="ui-checkbox" :class="[disabled && 'ui-checkbox-disabled']"
    @checked-change="onCheckedChange"
  >
    <CheckboxIndicator
      keep-mounted
      class="ui-checkbox-icon" :class="[checked && 'ui-checkbox-icon-checked', indeterminate && 'ui-checkbox-icon-indeterminate']"
    >
      <i v-if="checked" class="ui-checkbox-check i-carbon-checkmark" />
      <span v-else-if="indeterminate" class="ui-checkbox-dash" />
    </CheckboxIndicator>
    <span v-if="$slots.default" class="ui-checkbox-label">
      <slot />
    </span>
  </Checkbox>
</template>

<style>
.ui-checkbox {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding-left: 5px;
  font-size: 14px;
  cursor: pointer;
}

.ui-checkbox > input {
  position: absolute;
  top: 0;
  left: 0;
  width: 0;
  height: 0;
  opacity: 0;
}

.ui-checkbox-icon {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  width: 14px;
  height: 14px;
  background: var(--ui-color-bg-2);
  border: 2px solid var(--ui-color-fill-3);
  border-radius: var(--ui-radius-sm);
}

.ui-checkbox:hover .ui-checkbox-icon {
  border-color: var(--ui-color-fill-4);
}

.ui-checkbox-icon-checked,
.ui-checkbox-icon-indeterminate {
  background: var(--ui-color-primary);
  border-color: transparent;
}

.ui-checkbox-check {
  color: #fff;
  font-size: 10px;
}

.ui-checkbox-dash {
  width: 6px;
  height: 2px;
  background: #fff;
  border-radius: 1px;
}

.ui-checkbox-label {
  margin-left: 8px;
  color: var(--ui-color-text-1);
  line-height: 22px;
}

.ui-checkbox-disabled {
  cursor: not-allowed;
}

.ui-checkbox-disabled .ui-checkbox-icon {
  background: var(--ui-color-fill-2);
  border-color: var(--ui-color-fill-3);
}

.ui-checkbox-disabled .ui-checkbox-icon-checked {
  background: var(--ui-color-primary-light-3);
  border-color: transparent;
}

.ui-checkbox-disabled .ui-checkbox-label {
  color: var(--ui-color-text-4);
}
</style>
