// @vitest-environment jsdom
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

  it('replaceChildren leaves exactly the given children', () => {
    const node = document.createElement('div')
    node.append('old-1', 'old-2')

    replaceChildrenImpl.call(node, 'a', 'b')

    expect([...node.childNodes].map(n => n.textContent)).toEqual(['a', 'b'])

    replaceChildrenImpl.call(node)

    expect(node.childNodes).toHaveLength(0)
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
