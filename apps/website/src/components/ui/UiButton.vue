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

const classes = computed(() => [
  'ui-btn',
  `ui-btn-${props.variant}`,
  `ui-btn-${props.size}`,
  `ui-btn-shape-${props.shape}`,
  props.intent !== 'normal' && `ui-btn-intent-${props.intent}`,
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

<style scoped>
.ui-btn {
  --btn-color: var(--ui-color-text-2);
  --btn-bg: var(--ui-color-fill-2);
  --btn-border: transparent;
  --btn-hover-color: var(--btn-color);
  --btn-hover-bg: var(--ui-color-fill-3);
  --btn-hover-border: var(--btn-border);
  --btn-active-color: var(--btn-color);
  --btn-active-bg: var(--ui-color-fill-4);

  display: inline-flex;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 32px;
  padding: 0 15px;
  color: var(--btn-color);
  font-family: inherit;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.5715;
  white-space: nowrap;
  background: var(--btn-bg);
  border: 1px solid var(--btn-border);
  border-radius: var(--ui-radius-sm);
  outline: none;
  cursor: pointer;
  transition: all 0.1s cubic-bezier(0, 0, 1, 1);
  user-select: none;
}

.ui-btn:hover:not(:disabled) {
  color: var(--btn-hover-color);
  background: var(--btn-hover-bg);
  border-color: var(--btn-hover-border);
}

.ui-btn:active:not(:disabled) {
  color: var(--btn-active-color);
  background: var(--btn-active-bg);
}

.ui-btn:disabled {
  cursor: not-allowed;
}

.ui-btn:focus-visible {
  box-shadow: 0 0 0 2px var(--ui-color-link-light-1);
}

.ui-btn-primary {
  --btn-color: #fff;
  --btn-bg: var(--ui-color-primary);
  --btn-hover-bg: var(--ui-color-primary-hover);
  --btn-active-bg: var(--ui-color-primary-active);
}

.ui-btn-primary:disabled {
  color: #fff;
  background: var(--ui-color-primary-light-3);
}

.ui-btn-outline {
  --btn-color: var(--ui-color-primary);
  --btn-bg: transparent;
  --btn-border: var(--ui-color-primary);
  --btn-hover-color: var(--ui-color-primary-hover);
  --btn-hover-bg: transparent;
  --btn-hover-border: var(--ui-color-primary-hover);
  --btn-active-color: var(--ui-color-primary-active);
  --btn-active-bg: transparent;
}

.ui-btn-text {
  --btn-color: var(--ui-color-primary);
  --btn-bg: transparent;
  --btn-hover-bg: var(--ui-color-fill-2);
  --btn-active-bg: var(--ui-color-fill-3);
}

.ui-btn-dashed {
  --btn-border: var(--ui-color-border-3);
}

.ui-btn-intent-danger.ui-btn-primary {
  --btn-color: #fff;
  --btn-bg: var(--ui-color-danger);
  --btn-hover-bg: var(--ui-color-danger-hover);
  --btn-active-bg: var(--ui-color-danger-active);
}

.ui-btn-intent-danger.ui-btn-primary:disabled {
  background: var(--ui-color-danger-light-3);
}

.ui-btn-intent-danger.ui-btn-secondary {
  --btn-color: var(--ui-color-danger);
  --btn-bg: var(--ui-color-danger-light-1);
  --btn-hover-bg: var(--ui-color-danger-light-2);
  --btn-active-bg: var(--ui-color-danger-light-3);
}

.ui-btn-intent-danger.ui-btn-outline {
  --btn-color: var(--ui-color-danger);
  --btn-border: var(--ui-color-danger);
  --btn-hover-color: var(--ui-color-danger-hover);
  --btn-hover-border: var(--ui-color-danger-hover);
  --btn-active-color: var(--ui-color-danger-active);
}

.ui-btn-intent-danger.ui-btn-text {
  --btn-color: var(--ui-color-danger);
}

.ui-btn-intent-warning {
  --btn-color: var(--ui-color-warning);
}

.ui-btn-intent-warning.ui-btn-secondary {
  --btn-bg: var(--ui-color-warning-light-1);
  --btn-hover-bg: var(--ui-color-warning-light-2);
}

.ui-btn-intent-success {
  --btn-color: var(--ui-color-success);
}

.ui-btn-intent-success.ui-btn-secondary {
  --btn-bg: var(--ui-color-success-light-1);
  --btn-hover-bg: var(--ui-color-success-light-2);
}

.ui-btn-mini {
  height: 24px;
  padding: 0 11px;
  font-size: 12px;
}

.ui-btn-small {
  height: 28px;
}

.ui-btn-large {
  height: 36px;
  padding: 0 19px;
}

.ui-btn-shape-round {
  border-radius: 9999px;
}

.ui-btn-shape-circle {
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: var(--ui-radius-circle);
}

.ui-btn-shape-circle.ui-btn-mini {
  width: 24px;
  height: 24px;
}

.ui-btn-shape-circle.ui-btn-small {
  width: 28px;
  height: 28px;
}

.ui-btn-shape-circle.ui-btn-large {
  width: 36px;
  height: 36px;
}

.ui-btn-long {
  display: flex;
  width: 100%;
}

.ui-btn-only-icon {
  width: 32px;
  padding: 0;
}

.ui-btn-only-icon.ui-btn-mini {
  width: 24px;
}

.ui-btn-only-icon.ui-btn-small {
  width: 28px;
}

.ui-btn-only-icon.ui-btn-large {
  width: 36px;
}

.ui-btn-icon {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
}

.ui-btn-mini .ui-btn-icon:not(:only-child),
.ui-btn-small .ui-btn-icon:not(:only-child) {
  margin-right: 4px;
}

.ui-btn-medium .ui-btn-icon:not(:only-child),
.ui-btn-large .ui-btn-icon:not(:only-child) {
  margin-right: 8px;
}

.ui-btn-spinner {
  width: 14px;
  height: 14px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: var(--ui-radius-circle);
  animation: ui-btn-spin 0.8s linear infinite;
}

@keyframes ui-btn-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 767.98px) {
  .ui-btn-medium {
    height: 36px;
  }

  .ui-btn-shape-circle.ui-btn-medium {
    width: 36px;
    height: 36px;
  }
}
</style>
