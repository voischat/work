<script setup lang="ts">
import type { UiButtonProps } from './button'
import { Button as UiSdkButton } from '@ui-sdk/vue/button'
import { computed, useSlots } from 'vue'

const props = withDefaults(defineProps<UiButtonProps>(), {
  variant: 'secondary',
  intent: 'normal',
  size: 'medium',
  shape: 'square',
  long: false,
  loading: false,
  disabled: false,
  htmlType: 'button',
})

const emit = defineEmits<{
  click: [event: MouseEvent]
}>()

const slots = useSlots()
const iconOnly = computed(() => Boolean(slots.icon) && !slots.default)

const variantClass = computed(() => ({
  primary: 'ui-btn-primary',
  secondary: 'ui-btn-secondary',
  outline: 'ui-btn-outline',
  text: 'ui-btn-text',
  dashed: 'ui-btn-dashed',
} as Record<string, string>)[props.variant] ?? 'ui-btn-secondary')

const intentClass = computed(() => ({
  normal: '',
  danger: 'ui-btn-intent-danger',
  warning: 'ui-btn-intent-warning',
  success: 'ui-btn-intent-success',
} as Record<string, string>)[props.intent] ?? '')

const sizeClass = computed(() => ({
  mini: 'ui-btn-mini',
  small: 'ui-btn-small',
  medium: 'ui-btn-medium',
  large: 'ui-btn-large',
} as Record<string, string>)[props.size] ?? 'ui-btn-medium')

const shapeClass = computed(() => ({
  square: 'ui-btn-shape-square',
  round: 'ui-btn-shape-round',
  circle: 'ui-btn-shape-circle',
} as Record<string, string>)[props.shape] ?? 'ui-btn-shape-square')

const classes = computed(() => [
  'ui-btn',
  variantClass.value,
  sizeClass.value,
  shapeClass.value,
  intentClass.value,
  props.long && 'ui-btn-long',
  props.loading && 'ui-btn-loading',
  iconOnly.value && 'ui-btn-only-icon',
])

function onClick(event: MouseEvent) {
  emit('click', event)
}
</script>

<template>
  <UiSdkButton
    :type="htmlType"
    :class="classes"
    :disabled="disabled || loading"
    @click="onClick"
  >
    <span v-if="loading" class="ui-btn-icon ui-btn-spinner" aria-hidden="true" />
    <span v-else-if="$slots.icon" class="ui-btn-icon">
      <slot name="icon" />
    </span>
    <span v-if="$slots.default" class="ui-btn-label">
      <slot />
    </span>
  </UiSdkButton>
</template>
