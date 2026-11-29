import type { InjectionKey, Ref } from 'vue'

export interface FormRule {
  validator?: (value: unknown, callback: (error?: string) => void) => void
  required?: boolean
}

export type FormRules = Record<string, FormRule | FormRule[]>

export interface FormContext {
  errors: Ref<Record<string, string>>
  layout: Ref<'horizontal' | 'vertical'>
  autoLabelWidth: Ref<boolean>
  labelWidth: Ref<number>
  reportLabelWidth: (width: number) => void
  required: (field?: string) => boolean
  triggers: Map<string, string[]>
}

export const formKey: InjectionKey<FormContext> = Symbol('ui-form')
