import { describe, expect, it } from 'vitest'
import {
  AggregateErrorShim,
  allSettledImpl,
  arrayAtImpl,
  arrayWithImpl,
  blobArrayBufferImpl,
  blobTextImpl,
  FinalizationRegistryShim,
  findLastImpl,
  findLastIndexImpl,
  fromEntriesImpl,
  getAnimationsImpl,
  hasOwnImpl,
  queueMicrotaskImpl,
  replaceAllImpl,
  replaceChildrenImpl,
  stringAtImpl,
  toReversedImpl,
  toSortedImpl,
  toSplicedImpl,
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

  it('array at, toSorted, toReversed, toSpliced and with match the native implementations', () => {
    const values = [3, 1, 2]
    expect(arrayAtImpl.call(values, -1)).toBe(2)
    expect(arrayAtImpl.call(values, 10)).toBeUndefined()
    expect(stringAtImpl.call('abc', -1)).toBe('c')
    expect(toSortedImpl.call(values)).toEqual(values.toSorted())
    expect(values).toEqual([3, 1, 2])
    const toSorted = toSortedImpl as unknown as (this: number[], compareFn?: (a: number, b: number) => number) => number[]
    expect(toSorted.call(values, (a, b) => b - a)).toEqual([3, 2, 1])
    expect(toReversedImpl.call(values)).toEqual(values.toReversed())
    expect(toSplicedImpl.call(values, 1, 1, 9)).toEqual([3, 9, 2])
    expect(arrayWithImpl.call(values, -1, 7)).toEqual([3, 1, 7])
    expect(() => arrayWithImpl.call(values, 5, 7)).toThrow(RangeError)
    const last = findLastImpl as unknown as (this: number[], predicate: (value: number) => unknown) => number | undefined
    const lastIndex = findLastIndexImpl as unknown as (this: number[], predicate: (value: number) => unknown) => number
    expect(last.call(values, value => value < 3)).toBe(2)
    expect(lastIndex.call(values, value => value < 3)).toBe(2)
  })

  it('blob arrayBuffer and text match the native implementations', async () => {
    const blob = new Blob(['hello ', 'world'])

    const nativeBuffer = new Uint8Array(await blob.arrayBuffer())
    const fallbackBuffer = new Uint8Array(await blobArrayBufferImpl.call(blob))
    expect(fallbackBuffer).toEqual(nativeBuffer)
    expect(await blobTextImpl.call(blob)).toBe('hello world')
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
