import type { InjectionKey, Ref } from 'vue'

export interface RadioContext {
  value: Ref<string | number | undefined>
  type: Ref<'radio' | 'button'>
  registerValue: (value: string | number) => void
  unregisterValue: (value: string | number) => void
}

export const radioKey: InjectionKey<RadioContext> = Symbol('ui-radio')
