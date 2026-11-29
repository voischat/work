import type { InjectionKey } from 'vue'

export interface DropdownContext {
  close: () => void
  hideOnSelect: boolean
}

export const dropdownKey: InjectionKey<DropdownContext> = Symbol('ui-dropdown')
