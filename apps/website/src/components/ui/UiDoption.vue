<script setup lang="ts">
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
  click: [event: MouseEvent]
}>()

const dropdown = inject(dropdownKey, undefined)

const classes = computed(() => [
  'ui-doption',
  `ui-doption-${props.type}`,
  props.disabled && 'ui-doption-disabled',
])

function onClick(event: MouseEvent) {
  if (props.disabled)
    return
  emit('click', event)
  if (dropdown?.hideOnSelect)
    dropdown.close()
}
</script>

<template>
  <button type="button" :class="classes" :disabled="disabled" @click="onClick">
    <slot />
  </button>
</template>

<style scoped>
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

.ui-doption:hover {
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
