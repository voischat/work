import type { InjectionKey, Ref } from 'vue'

export interface TabPaneRecord {
  key: string
  title: string
}

export interface TabsContext {
  activeKey: Ref<string>
  register: (record: TabPaneRecord) => void
  unregister: (record: TabPaneRecord) => void
  select: (key: string) => void
}

export const tabsKey: InjectionKey<TabsContext> = Symbol('ui-tabs')
