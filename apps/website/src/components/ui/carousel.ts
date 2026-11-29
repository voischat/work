import type { InjectionKey, Ref } from 'vue'

export interface CarouselContext {
  active: Ref<number>
  register: () => number
  unregister: (id: number) => void
  indexOf: (id: number) => number
}

export const carouselKey: InjectionKey<CarouselContext> = Symbol('ui-carousel')
