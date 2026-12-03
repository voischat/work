import { describe, expect, it } from 'vitest'
import { includesAll, toggleKey, toggleKeys } from './tableSelection'

const universe = [1, 2, 3]

function subsets(values: number[]): number[][] {
  return values.reduce<number[][]>(
    (result, value) => [
      ...result,
      ...result.map(subset => [...subset, value]),
    ],
    [[]],
  )
}

describe('table selection invariants', () => {
  it('toggleKeys agrees with a set reference for every subset pair', () => {
    for (const keys of subsets(universe)) {
      for (const targets of subsets(universe)) {
        for (const checked of [true, false]) {
          const expected = new Set(keys)

          for (const target of targets) {
            if (checked)
              expected.add(target)
            else expected.delete(target)
          }

          const result = toggleKeys(keys, targets, checked)
          const label = `keys=${keys} targets=${targets} checked=${checked}`

          expect(new Set(result).size, label).toBe(result.length)
          expect([...result].sort((left, right) => Number(left) - Number(right)), label)
            .toEqual([...expected].sort((left, right) => Number(left) - Number(right)))
          expect(includesAll(result, targets), label).toBe(checked && targets.length > 0)
        }
      }
    }
  })

  it('toggling the same selection twice converges', () => {
    for (const keys of subsets(universe)) {
      for (const targets of subsets(universe)) {
        const once = toggleKeys(keys, targets, true)
        const twice = toggleKeys(once, targets, true)

        expect(twice).toEqual(once)
        expect(toggleKeys(once, targets, false)).toEqual(toggleKeys(keys, targets, false))
      }
    }
  })

  it('toggleKey is the single-key form of toggleKeys', () => {
    for (const keys of subsets(universe)) {
      for (const key of universe) {
        for (const checked of [true, false])
          expect(toggleKey(keys, key, checked)).toEqual(toggleKeys(keys, [key], checked))
      }
    }
  })
})
