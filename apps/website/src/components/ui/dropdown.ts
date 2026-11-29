import type { InjectionKey, Ref } from 'vue'

export interface DropdownContext {
  hideOnSelect: Ref<boolean>
}

export const dropdownKey: InjectionKey<DropdownContext> = Symbol('ui-dropdown')
