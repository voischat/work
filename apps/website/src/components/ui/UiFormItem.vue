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
