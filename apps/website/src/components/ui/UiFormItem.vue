<script setup lang="ts">
import { Field, FieldError, FieldLabel } from '@ui-sdk/vue/field'
import { computed, inject, onMounted, onUpdated, useTemplateRef } from 'vue'
import { formKey } from './form'

const props = withDefaults(defineProps<{
  field?: string
  label?: string
  hideLabel?: boolean
  validateTrigger?: string | string[]
}>(), {
  field: undefined,
  label: '',
  hideLabel: false,
  validateTrigger: undefined,
})

const slots = defineSlots<{
  default?: () => any
  label?: () => any
}>()

const form = inject(formKey, undefined)
const labelRef = useTemplateRef<HTMLElement | { $el?: HTMLElement }>('labelRef')

const error = computed(() => props.field ? form?.errors.value[props.field] : undefined)
const isRequired = computed(() => form?.required(props.field) ?? false)
const vertical = computed(() => form?.layout.value === 'vertical')
const autoLabel = computed(() => form?.autoLabelWidth.value ?? false)
const showLabel = computed(() => !props.hideLabel && Boolean(props.label || slots.label))
const labelStyle = computed(() => {
  if (vertical.value || !autoLabel.value || !form?.labelWidth.value)
    return undefined
  return { width: `${Math.max(40, form.labelWidth.value)}px` }
})

function report() {
  if (!props.field || !labelRef.value)
    return
  const el = labelRef.value instanceof HTMLElement
    ? labelRef.value
    : labelRef.value.$el
  if (el)
    form?.reportLabelWidth(el.scrollWidth)
}

onMounted(() => {
  if (props.field && props.validateTrigger) {
    const list = Array.isArray(props.validateTrigger)
      ? props.validateTrigger
      : [props.validateTrigger]
    form?.triggers.set(props.field, list)
  }
  report()
})
onUpdated(report)
</script>

<template>
  <Field
    :name="field"
    :invalid="Boolean(error)"
    class="ui-form-item" :class="[
      vertical && 'ui-form-item-vertical',
      autoLabel && 'ui-form-item-auto',
      error && 'ui-form-item-invalid',
      hideLabel && 'ui-form-item-hide-label',
    ]"
    :data-field="field"
  >
    <FieldLabel v-if="showLabel" ref="labelRef" class="ui-form-item-label" :style="labelStyle">
      <span v-if="isRequired && !slots.label" class="ui-form-item-required">*</span>
      <slot name="label">
        {{ label }}
      </slot>
    </FieldLabel>
    <div class="ui-form-item-control">
      <slot />
      <FieldError v-if="error" class="ui-form-item-error">
        {{ error }}
      </FieldError>
    </div>
  </Field>
</template>

<style scoped>
.ui-form-item {
  display: flex;
  align-items: flex-start;
  margin-bottom: 20px;
}

.ui-form-item-label {
  display: flex;
  flex: 0 0 calc(100% * 5 / 24);
  gap: 4px;
  align-items: center;
  justify-content: flex-end;
  padding-right: 16px;
  overflow: hidden;
  color: var(--ui-color-text-2);
  font-size: 14px;
  line-height: 32px;
  white-space: nowrap;
}

.ui-form-item-auto .ui-form-item-label {
  flex: none;
  width: auto;
}

.ui-form-item-required {
  color: var(--ui-color-danger);
}

.ui-form-item-control {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  align-items: center;
  min-width: 0;
  min-height: 32px;
}

.ui-form-item-control > :deep(.ui-input),
.ui-form-item-control > :deep(.ui-date-picker),
.ui-form-item-control > :deep(.ui-autocomplete),
.ui-form-item-control > :deep(.ui-input-group) {
  width: 100%;
}

.ui-form-item-error {
  flex-basis: 100%;
  margin-top: 4px;
  color: var(--ui-color-danger);
  font-size: 12px;
  line-height: 20px;
}

.ui-form-item-vertical {
  display: block;
}

.ui-form-item-vertical .ui-form-item-label {
  justify-content: flex-start;
  width: auto;
  padding-right: 0;
  margin-bottom: 8px;
  line-height: 22px;
}

.ui-form-item-invalid :deep(.ui-input),
.ui-form-item-invalid :deep(.ui-select),
.ui-form-item-invalid :deep(.ui-date-trigger) {
  background: var(--ui-color-danger-light-1);
  border-color: transparent;
}

@media (max-width: 767.98px) {
  .ui-form-item {
    display: block;
  }

  .ui-form-item-label {
    flex: none;
    width: auto !important;
    justify-content: flex-start;
    padding-right: 0;
    margin-bottom: 6px;
    line-height: 22px;
    text-align: left;
    white-space: normal;
  }

  .ui-form-item-control {
    width: 100%;
  }

  .ui-form-item-control > :deep(.ui-input),
  .ui-form-item-control > :deep(.ui-date-picker),
  .ui-form-item-control > :deep(.ui-autocomplete),
  .ui-form-item-control > :deep(.ui-input-group) {
    max-width: 100%;
  }

  .ui-form-item-control > :deep(.ui-btn) {
    width: 100%;
    margin-left: 0;
  }
}
</style>
