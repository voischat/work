import { describe, expect, it } from 'vitest'
import {
  AggregateErrorShim,
  FinalizationRegistryShim,
  getAnimationsImpl,
  queueMicrotaskImpl,
  replaceChildrenImpl,
  WeakRefShim,
} from './chrome70'

describe('chrome70 polyfills', () => {
  it('queueMicrotask runs after the current task and before timers', async () => {
    const order: string[] = []

    await new Promise<void>((resolve) => {
      queueMicrotaskImpl(() => order.push('microtask'))
      setTimeout(() => {
        order.push('timeout')
        resolve()
      }, 0)
      order.push('sync')
    })

    expect(order).toEqual(['sync', 'microtask', 'timeout'])
    expect(() => queueMicrotaskImpl(null as any)).toThrow(TypeError)
  })

  it('replaceChildren clears existing children before appending', () => {
    const calls: unknown[][] = []
    const child = {}
    const node = {
      firstChild: child as unknown,
      removeChild(removed: unknown) {
        calls.push(['remove', removed])
        this.firstChild = null
      },
      append(...children: unknown[]) {
        calls.push(['append', ...children])
      },
    }

    replaceChildrenImpl.call(node as any, 'a', 'b')

    expect(calls).toEqual([
      ['remove', child],
      ['append', 'a', 'b'],
    ])
  })

  it('getAnimations reports no running animations', () => {
    expect(getAnimationsImpl()).toEqual([])
  })

  it('weakRef and FinalizationRegistry keep the target alive', () => {
    const target = { id: 1 }
    expect(new WeakRefShim(target).deref()).toBe(target)

    const registry = new FinalizationRegistryShim()
    expect(registry.register({}, 'held', {})).toBeUndefined()
    expect(registry.unregister({})).toBeUndefined()
  })

  it('aggregateError exposes its errors and keeps the message', () => {
    const error = new AggregateErrorShim([1, 2], 'boom')

    expect(error).toBeInstanceOf(Error)
    expect(error.name).toBe('AggregateError')
    expect(error.message).toBe('boom')
    expect(error.errors).toEqual([1, 2])
  })
})
