import { describe, expect, it } from 'vitest'
import { pickFromResponse } from './response'

const KEYS = ['a', 'b', 'c'] as const
const PICK_KEYS = ['a', 'b', 'c', 'missing'] as const

function subsets<T>(values: readonly T[]): T[][] {
  return values.reduce<T[][]>(
    (result, value) => [
      ...result,
      ...result.map(subset => [...subset, value]),
    ],
    [[]],
  )
}

function payloadFrom(mask: number): Record<string, number> {
  const record: Record<string, number> = {}

  KEYS.forEach((key, index) => {
    if (mask & (1 << index))
      record[key] = index + 1
  })

  return record
}

const PAYLOADS = Array.from({ length: 1 << KEYS.length }, (_, mask) => payloadFrom(mask))
const PICK_SETS = subsets(PICK_KEYS)

const unwrapped = [
  {
    label: 'array',
    value: [1, 2, 3],
  },
  {
    label: 'nested array',
    value: [
      [1],
      [2],
    ],
  },
  { label: 'null', value: null },
  { label: 'undefined', value: undefined },
  { label: 'zero', value: 0 },
  { label: 'negative', value: -1 },
  { label: 'fraction', value: 1.5 },
  { label: 'NaN', value: Number.NaN },
  { label: 'empty string', value: '' },
  { label: 'string', value: 'weila' },
  { label: 'true', value: true },
  { label: 'false', value: false },
  {
    label: 'symbol',
    value: Symbol('value'),
  },
  {
    label: 'function',
    value: () => 1,
  },
  { label: 'empty object', value: {} },
]

const absentPicks = [
  undefined,
  [],
  ['missing'],
  ['a'],
  ['business'],
  ['missing', 'absent'],
]

describe('an unwrapped array, primitive, null or undefined passes through unchanged', () => {
  it('returns the very same value for picks its value cannot own', () => {
    for (const { label, value } of unwrapped) {
      for (const pick of absentPicks)
        expect(pickFromResponse(value, pick), `${label} pick ${String(pick)}`).toBe(value)
    }
  })

  it('returns the same reference for every payload when no requested key is present', () => {
    for (const payload of PAYLOADS) {
      for (const pick of PICK_SETS) {
        if (pick.length === 0)
          continue
        const absent = pick.every(key => !Object.hasOwn(payload, key))

        if (absent)
          expect(pickFromResponse(payload, pick), `${JSON.stringify(payload)} pick ${pick}`).toBe(payload)
      }
    }
  })
})

describe('a multi-key payload returns exactly the requested present keys', () => {
  it('copies only the requested own keys that exist', () => {
    for (const payload of PAYLOADS) {
      for (const pick of PICK_SETS) {
        if (pick.length < 2)
          continue
        const present = pick.filter(key => Object.hasOwn(payload, key))
        const label = `${JSON.stringify(payload)} pick ${pick}`
        const result = pickFromResponse(payload, pick)

        if (present.length === 0) {
          expect(result, label).toBe(payload)
          continue
        }

        const expected = Object.fromEntries(present.map(key => [key, payload[key]]))
        expect(result, label).toEqual(expected)
        expect(Object.keys(result as object).sort(), label).toEqual([...present].sort())
      }
    }
  })

  it('never copies an inherited key', () => {
    const payload = Object.assign(Object.create({ inherited: 1 }), { own: 2 })

    expect(pickFromResponse(payload, ['inherited', 'own'])).toEqual({ own: 2 })
    expect(pickFromResponse(payload, ['inherited'])).toBe(payload)
  })
})

describe('a single-key payload returns the value of an owned key', () => {
  it('unwraps an owned key and keeps the payload otherwise', () => {
    for (const payload of PAYLOADS) {
      for (const key of ['a', 'b', 'c', 'missing'] as const) {
        const own = Object.hasOwn(payload, key)
        const label = `${JSON.stringify(payload)} pick ${key}`
        const result = pickFromResponse(payload, [key])

        if (own)
          expect(result, label).toBe(payload[key])
        else
          expect(result, label).toBe(payload)
      }
    }
  })

  it('reads numeric and length keys on arrays', () => {
    const values = [7, 8]

    expect(pickFromResponse(values, ['0'])).toBe(7)
    expect(pickFromResponse(values, ['2'])).toBe(values)
    expect(pickFromResponse(values, ['length'])).toBe(2)
    expect(pickFromResponse(values, ['missing'])).toBe(values)
  })
})

describe('pickFromResponse never throws', () => {
  it('returns for every representative value and pick list', () => {
    const pickSets: Array<string[] | undefined> = [
      ...PICK_SETS,
      ['a', 'a', 'b'],
      ['toString'],
      ['__proto__'],
      ['0'],
    ]

    for (const { value } of unwrapped) {
      for (const payload of PAYLOADS) {
        for (const pick of pickSets) {
          expect(() => pickFromResponse(value, pick)).not.toThrow()
          expect(() => pickFromResponse(payload, pick)).not.toThrow()
        }
      }
    }
  })
})
