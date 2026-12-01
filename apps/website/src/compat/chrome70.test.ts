import { describe, expect, it } from 'vitest'
import {
  AggregateErrorShim,
  allSettledImpl,
  FinalizationRegistryShim,
  fromEntriesImpl,
  getAnimationsImpl,
  hasOwnImpl,
  queueMicrotaskImpl,
  replaceAllImpl,
  replaceChildrenImpl,
  WeakRefShim,
} from './chrome70'

describe('chrome70 polyfills', () => {
  it('fromEntries matches the native implementation', () => {
    const cases: Array<Iterable<readonly [PropertyKey, unknown]>> = [
      [
        ['a', 1],
        ['b', 2],
      ],
      new Map<PropertyKey, unknown>([
        [
          'x',
          { deep: true },
        ],
        [
          Symbol('s'),
          'symbol',
        ],
      ]),
      [
        [
          '__proto__',
          { polluted: true },
        ],
      ],
      [],
    ]

    for (const entries of cases)
      expect(fromEntriesImpl(entries)).toEqual(Object.fromEntries(entries))
    expect(Object.getPrototypeOf(fromEntriesImpl([
      [
        '__proto__',
        { polluted: true },
      ],
    ]))).toBe(Object.prototype)
    expect(() => fromEntriesImpl(null as any)).toThrow(TypeError)
  })

  it('hasOwn ignores inherited properties', () => {
    const inherited = Object.create({ inherited: 1 })
    inherited.own = 2

    expect(hasOwnImpl(inherited, 'own')).toBe(true)
    expect(hasOwnImpl(inherited, 'inherited')).toBe(false)
    expect(() => hasOwnImpl(null as any, 'x')).toThrow(TypeError)
  })

  it('allSettled matches the native implementation and preserves order', async () => {
    const thenable = {
      then: (resolve: (value: number) => void) => resolve(4),
    } as unknown as PromiseLike<number>
    const input: Array<number | PromiseLike<number>> = [
      Promise.resolve(1),
      Promise.reject(new Error('boom')),
      3,
      thenable,
    ]
    const expected = await Promise.allSettled(input)
    const actual = await allSettledImpl(input)

    expect(actual).toEqual(expected)
    expect(actual.map(item => item.status)).toEqual([
      'fulfilled',
      'rejected',
      'fulfilled',
      'fulfilled',
    ])
  })

  it('replaceAll matches the native implementation', () => {
    const cases: Array<[string, string | RegExp, string | ((substring: string, ...args: any[]) => string)]> = [
      ['a-b-c', '-', '+'],
      ['x.y.x.y', '.', '$&$&'],
      ['abc', '', '|'],
      ['price: $5', '$', '$$'],
      [
        'abcabc',
        'b',
        (match: string) => match.toUpperCase(),
      ],
      ['a1b2', /\d/g, '#'],
    ]

    for (const [source, search, replacement] of cases) {
      const expected = (String.prototype.replaceAll as any).call(source, search, replacement)
      expect(replaceAllImpl(source, search, replacement)).toBe(expected)
    }
    expect(() => replaceAllImpl('abc', /\d/, '#')).toThrow(TypeError)
  })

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
