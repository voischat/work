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

const classes = computed(() => [
  'ui-doption',
  `ui-doption-${props.type}`,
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

<style>
.ui-doption {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  padding: 5px 16px;
  color: var(--ui-color-text-1);
  font-family: inherit;
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.ui-doption[data-highlighted] {
  background: var(--ui-color-fill-2);
}

.ui-doption-disabled {
  color: var(--ui-color-text-4);
  cursor: not-allowed;
}

.ui-doption-disabled:hover {
  background: none;
}

.ui-doption-warning {
  color: var(--ui-color-warning);
}

.ui-doption-danger {
  color: var(--ui-color-danger);
}

.ui-doption-success {
  color: var(--ui-color-success);
}
</style>
