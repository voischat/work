import { describe, expect, it } from 'vitest'

const native = {
  fromEntries: Object.fromEntries,
  hasOwn: Object.hasOwn,
  replaceAll: String.prototype.replaceAll,
  allSettled: Promise.allSettled.bind(Promise),
  arrayAt: Array.prototype.at,
  toSorted: Array.prototype.toSorted,
  toReversed: Array.prototype.toReversed,
  toSpliced: Array.prototype.toSpliced,
  arrayWith: Array.prototype.with,
  findLast: Array.prototype.findLast,
  findLastIndex: Array.prototype.findLastIndex,
  stringAt: String.prototype.at,
  blobText: Blob.prototype.text,
  blobArrayBuffer: Blob.prototype.arrayBuffer,
}

const {
  allSettledImpl,
  arrayAtImpl,
  arrayWithImpl,
  blobArrayBufferImpl,
  blobTextImpl,
  findLastImpl,
  findLastIndexImpl,
  fromEntriesImpl,
  hasOwnImpl,
  replaceAllImpl,
  stringAtImpl,
  toReversedImpl,
  toSortedImpl,
  toSplicedImpl,
} = await import('../compat/chrome70')

type Compare = (left: number, right: number) => number
type Splice = (this: number[], start: number, deleteCount?: number, ...items: number[]) => number[]
type WithIndex = (this: number[], index: number, value: number) => number[]
type FindPredicate = (this: number[], predicate: (value: number) => unknown) => number
type FindIndexPredicate = (this: number[], predicate: (value: number) => unknown) => number
type At = (this: number[], index: number) => number | undefined
type StringAt = (this: string, index: number) => string | undefined
type Replacement = string | ((substring: string, ...args: any[]) => string)
type NativeReplaceAll = (this: string, search: string | RegExp, replacement: Replacement) => string

const sorted = toSortedImpl as unknown as (this: number[], compareFn?: Compare) => number[]
const reversed = toReversedImpl as unknown as (this: number[]) => number[]
const spliced = toSplicedImpl as unknown as Splice
const withIndex = arrayWithImpl as unknown as WithIndex
const findLast = findLastImpl as unknown as FindPredicate
const findLastIndex = findLastIndexImpl as unknown as FindIndexPredicate
const at = arrayAtImpl as unknown as At
const stringAt = stringAtImpl as unknown as StringAt
const nativeReplaceAll = native.replaceAll as unknown as NativeReplaceAll
const nativeSpliced = native.toSpliced as unknown as Splice

function replaceAllNative(source: string, search: string | RegExp, replacement: Replacement): string {
  return nativeReplaceAll.call(source, search, replacement)
}

function strings(alphabet: string, maxLength: number): string[] {
  const result = ['']
  let level = ['']

  for (let length = 1; length <= maxLength; length++) {
    level = level.flatMap(prefix => [...alphabet].map(char => prefix + char))
    result.push(...level)
  }

  return result
}

function numberArrays(maxLength: number): number[][] {
  const result: number[][] = [[]]
  let level: number[][] = [[]]

  for (let length = 1; length <= maxLength; length++) {
    level = level.flatMap(current => [0, 1, 2].map(value => [...current, value]))
    result.push(...level)
  }

  return result
}

function sequences<T>(items: T[], maxLength: number): T[][] {
  const result: T[][] = [[]]
  let level: T[][] = [[]]

  for (let length = 1; length <= maxLength; length++) {
    level = level.flatMap(current => items.map(item => [...current, item]))
    result.push(...level)
  }

  return result
}

describe('fromEntries agrees with the native Object.fromEntries', () => {
  const keys = ['a', 'b', '__proto__']
  const values = [
    0,
    1,
    null,
    { deep: true },
  ]
  const pairs: Array<readonly [PropertyKey, unknown]> = keys.flatMap(key => values.map(value => [key, value] as const))

  it('produces the same own entries, prototype and order for every generated entry list', () => {
    for (const entries of sequences(pairs, 2)) {
      const actual = fromEntriesImpl(entries)
      const expected = native.fromEntries(entries)
      const label = JSON.stringify(entries.map(entry => entry[0]))

      expect(Object.entries(actual), label).toEqual(Object.entries(expected))
      expect(Object.getPrototypeOf(actual), label).toBe(Object.prototype)
    }
  })

  it('keeps the last value for a repeated key without polluting the prototype', () => {
    const actual = fromEntriesImpl([
      ['x', 1],
      ['x', 2],
      [
        '__proto__',
        { polluted: true },
      ],
    ])

    expect(Object.hasOwn(actual, '__proto__')).toBe(true)
    expect(Object.getPrototypeOf(actual)).toBe(Object.prototype)
    expect(actual.x).toBe(2)
  })
})

describe('hasOwn agrees with the native Object.hasOwn', () => {
  const targets: object[] = [
    {},
    { a: 1 },
    { b: 2, c: 3 },
    Object.assign(Object.create({ a: 1 }), { b: 2 }),
    Object.create({ inherited: 1 }),
    [1, 2],
    () => 1,
  ]
  const keys: PropertyKey[] = [
    'a',
    'b',
    'c',
    '0',
    '1',
    'length',
    'toString',
    'constructor',
    Symbol('s'),
  ]

  it('distinguishes own from inherited properties for every target and key', () => {
    for (const target of targets) {
      for (const key of keys)
        expect(hasOwnImpl(target, key), `${String(key)} on ${Object.prototype.toString.call(target)}`).toBe(native.hasOwn(target, key))
    }
  })
})

describe('replaceAll agrees with the native String.prototype.replaceAll', () => {
  const sources = strings('ab.', 4)
  const searches = [
    'a',
    'b',
    '.',
    'ab',
    '.a',
    '$',
    '',
    'zz',
  ]
  const replacements = ['X', '', '$&', '$$', '|']

  it('produces the same string for every literal search and replacement', () => {
    for (const source of sources) {
      for (const search of searches) {
        for (const replacement of replacements) {
          const label = JSON.stringify({ source, search, replacement })
          expect(replaceAllImpl(source, search, replacement), label).toBe(replaceAllNative(source, search, replacement))
        }
      }
    }
  })

  it('produces the same string for function replacements', () => {
    const replacement = (match: string) => `[${match}]`

    for (const source of sources) {
      for (const search of searches) {
        expect(replaceAllImpl(source, search, replacement), JSON.stringify({ source, search }))
          .toBe(replaceAllNative(source, search, replacement))
      }
    }
  })

  it('accepts global regular expressions and rejects non-global ones like the native method', () => {
    for (const source of sources) {
      for (const pattern of [/\d/g, /a/g, /[ab]/g]) {
        const actual = replaceAllImpl(source, pattern, '#')
        const expected = replaceAllNative(source, pattern, '#')
        expect(actual).toBe(expected)
      }

      expect(() => replaceAllImpl(source, /a/, '#'))
        .toThrow(TypeError)
      expect(() => replaceAllNative(source, /a/, '#'))
        .toThrow(TypeError)
    }
  })
})

describe('allSettled agrees with the native Promise.allSettled', () => {
  it('reports the same status, value and order for every generated input list', async () => {
    const factories: Array<() => number | PromiseLike<number>> = [
      () => 1,
      () => Promise.resolve(2),
      () => Promise.reject(new Error('boom')),
    ]

    for (const inputFactories of sequences(factories, 3)) {
      const input = inputFactories.map(create => create())
      const actual = await allSettledImpl(input)
      const expected = await native.allSettled(input)

      expect(actual).toEqual(expected)
    }
  })
})

describe('array at agrees with the native Array.prototype.at', () => {
  const indices = [
    -5,
    -4,
    -3,
    -2,
    -1,
    0,
    1,
    2,
    3,
    4,
    1.9,
    -1.9,
    Number.NaN,
    -0,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ]

  it('returns the same element or undefined for every array and index', () => {
    for (const values of numberArrays(3)) {
      for (const index of indices)
        expect(at.call(values, index), `at ${index} of ${values}`).toBe(native.arrayAt.call(values, index))
    }
  })
})

describe('string at agrees with the native String.prototype.at', () => {
  const indices = [
    -5,
    -4,
    -3,
    -2,
    -1,
    0,
    1,
    2,
    3,
    1.9,
    -1.9,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ]

  it('returns the same character or undefined for every string and index', () => {
    for (const source of strings('abc', 3)) {
      for (const index of indices)
        expect(stringAt.call(source, index), `at ${index} of ${JSON.stringify(source)}`).toBe(native.stringAt.call(source, index))
    }
  })
})

describe('toSorted and toReversed agree with the native copies', () => {
  it('sorts a copy by the same comparator and leaves the input untouched', () => {
    const comparators: Array<Compare | undefined> = [
      undefined,
      (left, right) => left - right,
      (left, right) => right - left,
      () => 0,
    ]

    for (const values of numberArrays(3)) {
      for (const compareFn of comparators) {
        const snapshot = [...values]
        expect(sorted.call(values, compareFn), `${JSON.stringify(values)}`).toEqual(native.toSorted.call(values, compareFn))
        expect(values).toEqual(snapshot)
      }
    }
  })

  it('reverses a copy and leaves the input untouched', () => {
    for (const values of numberArrays(3)) {
      const snapshot = [...values]
      expect(reversed.call(values), JSON.stringify(values)).toEqual(native.toReversed.call(values))
      expect(values).toEqual(snapshot)
    }
  })
})

describe('toSpliced agrees with the native Array.prototype.toSpliced', () => {
  const starts = [-4, -3, -2, -1, 0, 1, 2, 3, 4]
  const deleteCounts = [undefined, -1, 0, 1, 2, 5]
  const inserts = [
    [],
    [9],
    [9, 8],
  ]

  it('produces the same copy for every start, delete count and insert list', () => {
    for (const values of numberArrays(2)) {
      for (const start of starts) {
        for (const deleteCount of deleteCounts) {
          for (const items of inserts) {
            const snapshot = [...values]
            const label = JSON.stringify({ values, start, deleteCount, items })
            expect(spliced.call(values, start, deleteCount, ...items), label)
              .toEqual(nativeSpliced.call(values, start, deleteCount, ...items))
            expect(values, label).toEqual(snapshot)
          }
        }
      }
    }
  })
})

describe('array with agrees with the native Array.prototype.with', () => {
  it('replaces the element for every in-range index and throws RangeError outside', () => {
    for (const values of numberArrays(3)) {
      for (let index = -values.length - 2; index <= values.length + 2; index++) {
        const valid = index >= -values.length && index < values.length
        const label = JSON.stringify({ values, index })

        if (valid)
          expect(withIndex.call(values, index, 9), label).toEqual(native.arrayWith.call(values, index, 9))
        else
          expect(() => withIndex.call(values, index, 9), label).toThrow(RangeError)
      }
    }
  })
})

describe('findLast and findLastIndex agree with the native Array.prototype methods', () => {
  const predicates: Array<(value: number) => unknown> = [
    value => value > 1,
    value => value % 2 === 0,
    value => value < 0,
    () => true,
    () => false,
  ]

  it('find the same last value or index for every array and predicate', () => {
    for (const values of numberArrays(3)) {
      for (const predicate of predicates) {
        expect(findLast.call(values, predicate), JSON.stringify(values)).toBe(native.findLast.call(values, predicate))
        expect(findLastIndex.call(values, predicate), JSON.stringify(values)).toBe(native.findLastIndex.call(values, predicate))
      }
    }
  })
})

describe('blob text and arrayBuffer agree with the native Blob methods', () => {
  it('returns the same decoded text and bytes for every generated blob', async () => {
    for (const text of strings('ab\n', 3)) {
      const blob = new Blob([text])
      const actualBuffer = new Uint8Array(await blobArrayBufferImpl.call(blob))
      const expectedBuffer = new Uint8Array(await native.blobArrayBuffer.call(blob))

      expect(actualBuffer, JSON.stringify(text)).toEqual(expectedBuffer)
      expect(await blobTextImpl.call(blob), JSON.stringify(text)).toBe(await native.blobText.call(blob))
    }
  })
})
