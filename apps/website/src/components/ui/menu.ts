import type { InjectionKey } from 'vue'

export interface MenuContext {
  selectedKeys: () => string[]
  select: (key: string) => void
  autoOpen: boolean
}

export const menuKey: InjectionKey<MenuContext> = Symbol('ui-menu')
