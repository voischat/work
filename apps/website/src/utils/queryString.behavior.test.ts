import { describe, expect, it } from 'vitest'
import { stringifyQuery } from './queryString'

describe('stringifyQuery', () => {
  it('encodes keys and values as a URL query', () => {
    expect(stringifyQuery({ appid: 'a b', sign: 'x&y', et: '173' })).toBe('appid=a%20b&sign=x%26y&et=173')
  })

  it('skips undefined values and returns an empty string for an empty query', () => {
    expect(stringifyQuery({ appid: 'a', token: undefined })).toBe('appid=a')
    expect(stringifyQuery({})).toBe('')
  })
})
