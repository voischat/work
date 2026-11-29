import type { InjectionKey, Ref } from 'vue'

export interface StepsContext {
  current: Ref<number>
  items: Ref<number[]>
  register: () => number
  unregister: (id: number) => void
}

export const stepsKey: InjectionKey<StepsContext> = Symbol('ui-steps')
