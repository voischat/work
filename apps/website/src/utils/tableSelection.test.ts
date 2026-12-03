import { describe, expect, it } from 'vitest'
import { includesAll, toggleKey, toggleKeys } from './tableSelection'

describe('toggleKey', () => {
  it('appends a new key', () => {
    expect(toggleKey([], 'a', true)).toEqual(['a'])
  })

  it('skips a key already present', () => {
    expect(toggleKey(['a', 'b'], 'a', true)).toEqual(['a', 'b'])
  })

  it('removes a key and keeps the remaining order', () => {
    expect(toggleKey(['a', 'b', 'c'], 'b', false)).toEqual(['a', 'c'])
  })

  it('keeps the selection when removing a missing key', () => {
    expect(toggleKey(['a'], 'z', false)).toEqual(['a'])
  })

  it('handles numeric keys', () => {
    expect(toggleKey([1, 2], 2, false)).toEqual([1])
    expect(toggleKey([1], 2, true)).toEqual([1, 2])
  })
})

describe('toggleKeys', () => {
  it('appends targets in order and skips keys already present', () => {
    expect(toggleKeys(['a', 'b'], ['b', 'c', 'd'], true)).toEqual(['a', 'b', 'c', 'd'])
  })

  it('adds a duplicate target once', () => {
    expect(toggleKeys([], ['a', 'a', 'b'], true)).toEqual(['a', 'b'])
  })

  it('removes every target and keeps the remaining order', () => {
    expect(toggleKeys(['a', 'b', 'c', 'd'], ['d', 'b'], false)).toEqual(['a', 'c'])
  })

  it('returns a copy when targets are empty', () => {
    expect(toggleKeys(['a'], [], true)).toEqual(['a'])
    expect(toggleKeys(['a'], [], false)).toEqual(['a'])
  })

  it('returns an empty array when the selection is empty', () => {
    expect(toggleKeys([], ['a'], false)).toEqual([])
  })

  it('does not mutate the inputs', () => {
    const keys = ['a']
    const targets = ['b', 'a', 'c']
    const added = toggleKeys(keys, targets, true)

    expect(added).toEqual(['a', 'b', 'c'])
    expect(added).not.toBe(keys)
    expect(keys).toEqual(['a'])
    expect(targets).toEqual(['b', 'a', 'c'])

    const removed = toggleKeys(keys, ['a'], false)

    expect(removed).toEqual([])
    expect(removed).not.toBe(keys)
    expect(keys).toEqual(['a'])
  })
})

describe('includesAll', () => {
  it('is true when every target is selected', () => {
    expect(includesAll(['a', 'b', 'c'], ['a', 'c'])).toBe(true)
  })

  it('is false when the target list is empty', () => {
    expect(includesAll(['a'], [])).toBe(false)
  })

  it('is false when the selection is empty', () => {
    expect(includesAll([], ['a'])).toBe(false)
  })

  it('is false when a target is missing', () => {
    expect(includesAll(['a'], ['a', 'b'])).toBe(false)
  })
})
