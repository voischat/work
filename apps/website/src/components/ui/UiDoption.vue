<script setup lang="ts">
import { MenuItem } from '@ui-sdk/vue/menu'
import { computed, inject } from 'vue'
import { dropdownKey } from './dropdown'

const props = withDefaults(defineProps<{
  disabled?: boolean
  type?: 'normal' | 'warning' | 'danger' | 'success'
}>(), {
  disabled: false,
  type: 'normal',
})

const emit = defineEmits<{
  click: [event: Event]
}>()

const dropdown = inject(dropdownKey, undefined)

const closeOnSelect = computed(() => dropdown?.hideOnSelect.value ?? true)

const typeClass = computed(() => ({
  normal: '',
  warning: 'ui-doption-warning',
  danger: 'ui-doption-danger',
  success: 'ui-doption-success',
} as const)[props.type])

const classes = computed(() => [
  'ui-doption',
  typeClass.value,
  props.disabled && 'ui-doption-disabled',
])

function onSelect(event: Event) {
  if (props.disabled)
    return
  emit('click', event)
}
</script>

<template>
  <MenuItem
    :disabled="disabled"
    :destructive="type === 'danger'"
    :close-on-select="closeOnSelect"
    :class="classes"
    @select="onSelect"
  >
    <slot />
  </MenuItem>
</template>
