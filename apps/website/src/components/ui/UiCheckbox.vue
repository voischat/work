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
