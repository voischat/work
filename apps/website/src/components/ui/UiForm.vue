<script setup lang="ts">
import type { FormRule, FormRules } from './form'
import { provide, shallowRef, toRef } from 'vue'
import { formKey } from './form'

const props = withDefaults(defineProps<{
  model: Record<string, any>
  rules?: FormRules
  layout?: 'horizontal' | 'vertical'
  autoLabelWidth?: boolean
}>(), {
  rules: undefined,
  layout: 'horizontal',
  autoLabelWidth: false,
})

const emit = defineEmits<{
  submit: [payload: { values: any }]
  submitFailed: [payload: { values: any, errors: Record<string, string> }]
}>()

const errors = shallowRef<Record<string, string>>({})
const labelWidth = shallowRef(0)

function normalize(rule: FormRules[string]): FormRule[] {
  return Array.isArray(rule)
    ? rule
    : [rule]
}

function validateField(field: string): string | undefined {
  const rule = props.rules?.[field]
  if (!rule)
    return undefined
  for (const item of normalize(rule)) {
    let message: string | undefined
    item.validator?.(props.model[field], (error) => {
      if (error)
        message = error
    })
    if (message)
      return message
  }
  return undefined
}

function validateAll() {
  const next: Record<string, string> = {}
  for (const field of Object.keys(props.rules ?? {})) {
    const message = validateField(field)
    if (message)
      next[field] = message
  }
  errors.value = next
  return next
}

function required(field?: string) {
  if (!field)
    return false
  const rule = props.rules?.[field]
  if (!rule)
    return false
  let missing = false
  for (const item of normalize(rule)) {
    if (item.required)
      missing = true
    item.validator?.(undefined, (error) => {
      if (error)
        missing = true
    })
  }
  return missing
}

function reportLabelWidth(width: number) {
  if (!props.autoLabelWidth)
    return
  if (width > labelWidth.value)
    labelWidth.value = width
}

const triggers = new Map<string, string[]>()

provide(formKey, {
  errors,
  layout: toRef(props, 'layout'),
  autoLabelWidth: toRef(props, 'autoLabelWidth'),
  labelWidth,
  reportLabelWidth,
  required,
  triggers,
})

function submit(event?: Event) {
  event?.preventDefault()
  const next = validateAll()
  emit('submit', { values: props.model })
  if (Object.keys(next).length)
    emit('submitFailed', { values: props.model, errors: next })
}

function onFocusOut(event: FocusEvent) {
  const target = event.target as HTMLElement | null
  const item = target?.closest<HTMLElement>('[data-field]')
  const field = item?.dataset.field
  if (!field || !triggers.get(field)?.includes('blur'))
    return
  const message = validateField(field)
  const next = { ...errors.value }
  if (message)
    next[field] = message
  else
    delete next[field]
  errors.value = next
}

defineExpose({
  handleSubmit: submit,
  validate: validateAll,
})
</script>

<template>
  <form class="ui-form" @submit.prevent="submit" @focusout="onFocusOut">
    <slot />
  </form>
</template>

<style scoped>
.ui-form {
  width: 100%;
}

@media (max-width: 767.98px) {
  .ui-form > :deep(.ui-form-item:last-child:has(> .ui-form-item-control > .ui-btn)) {
    position: sticky;
    bottom: 0;
    z-index: 5;
    padding: 10px 0 calc(10px + env(safe-area-inset-bottom));
    margin-bottom: 0;
    background: var(--ui-color-bg-1);
    border-top: 1px solid var(--ui-color-border-2);
  }
}
</style>
