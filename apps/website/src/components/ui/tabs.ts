import type { InjectionKey } from 'vue'

export interface TabPaneRecord {
  key: string
  title: string
}

export interface TabsContext {
  register: (record: TabPaneRecord) => void
  unregister: (record: TabPaneRecord) => void
}

export const tabsKey: InjectionKey<TabsContext> = Symbol('ui-tabs')
