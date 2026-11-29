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
  beforeChange?: (value: string | number | boolean) => boolean | Promise<boolean>
}>(), {
  modelValue: undefined,
  checkedValue: true,
  uncheckedValue: false,
  checkedColor: undefined,
  uncheckedColor: undefined,
  disabled: false,
  defaultChecked: false,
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
    class="ui-switch" :class="[checked && 'ui-switch-checked', disabled && 'ui-switch-disabled']"
    :style="trackStyle"
    @checked-change="onCheckedChange"
  >
    <SwitchThumb class="ui-switch-handle" />
  </Switch>
</template>

<style>
.ui-switch {
  position: relative;
  box-sizing: border-box;
  min-width: 40px;
  height: 24px;
  padding: 0;
  overflow: hidden;
  line-height: 24px;
  vertical-align: middle;
  border: 0;
  border-radius: 12px;
  outline: none;
  cursor: pointer;
  transition: background-color 0.2s cubic-bezier(0.34, 0.69, 0.1, 1);
}

.ui-switch-handle {
  position: absolute;
  top: 4px;
  left: 4px;
  width: 16px;
  height: 16px;
  background: #fff;
  border-radius: var(--ui-radius-circle);
  transition: left 0.2s cubic-bezier(0.34, 0.69, 0.1, 1);
}

.ui-switch-checked .ui-switch-handle {
  left: calc(100% - 20px);
}

.ui-switch-disabled {
  cursor: not-allowed;
  opacity: 0.6;
}
</style>
