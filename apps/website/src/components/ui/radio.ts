import type { InjectionKey } from 'vue'
import type { Ref } from 'vue'

export interface RadioContext {
  value: Ref<string | number | undefined>
  type: Ref<'radio' | 'button'>
  select: (value: string | number) => void
}

export const radioKey: InjectionKey<RadioContext> = Symbol('ui-radio')
