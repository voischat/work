import type { InjectionKey } from 'vue'

export interface SelectOptionRecord {
  value: string | number
  label: string
  disabled?: boolean
}

export interface SelectContext {
  register: (record: SelectOptionRecord) => void
  unregister: (record: SelectOptionRecord) => void
}

export const selectKey: InjectionKey<SelectContext> = Symbol('ui-select')
