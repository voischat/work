<script setup lang="ts">
import { Switch, SwitchThumb } from '@ui-sdk/vue/switch'
import { computed, shallowRef, watch } from 'vue'

const props = withDefaults(defineProps<{
  modelValue?: string | number | boolean
  checkedValue?: string | number | boolean
  uncheckedValue?: string | number | boolean
  checkedColor?: string
  uncheckedColor?: string
  disabled?: boolean
  defaultChecked?: boolean
  ariaLabel?: string
  beforeChange?: (value: string | number | boolean) => boolean | Promise<boolean>
}>(), {
  modelValue: undefined,
  checkedValue: true,
  uncheckedValue: false,
  checkedColor: undefined,
  uncheckedColor: undefined,
  disabled: false,
  defaultChecked: false,
  ariaLabel: undefined,
  beforeChange: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number | boolean]
  'change': [value: string | number | boolean]
}>()

const internal = shallowRef(props.defaultChecked)

watch(() => props.defaultChecked, (value) => {
  if (props.modelValue === undefined)
    internal.value = value
})

const checked = computed(() => {
  if (props.modelValue !== undefined)
    return props.modelValue === props.checkedValue
  return internal.value
})

const trackStyle = computed(() => ({
  backgroundColor: checked.value
    ? (props.checkedColor ?? 'var(--ui-color-primary)')
    : (props.uncheckedColor ?? 'var(--ui-color-fill-4)'),
}))

function apply(next: boolean) {
  if (props.modelValue === undefined)
    internal.value = next
  const value = next ? props.checkedValue : props.uncheckedValue
  emit('update:modelValue', value)
  emit('change', value)
}

function onCheckedChange(next: boolean, details: { cancel: () => void }) {
  details.cancel()
  if (!props.beforeChange) {
    apply(next)
    return
  }
  Promise.resolve(props.beforeChange(next ? props.checkedValue : props.uncheckedValue))
    .then((allowed) => {
      if (allowed)
        apply(next)
    })
}
</script>

<template>
  <Switch
    :checked="checked"
    :disabled="disabled"
    :aria-label="ariaLabel"
    class="ui-switch" :class="[checked && 'ui-switch-checked', disabled && 'ui-switch-disabled']"
    :style="trackStyle"
    @checked-change="onCheckedChange"
  >
    <SwitchThumb class="ui-switch-handle" />
  </Switch>
</template>
