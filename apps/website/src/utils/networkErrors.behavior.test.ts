import { describe, expect, it } from 'vitest'
import { isHttpResponseContext } from './networkErrors'

describe('isHttpResponseContext', () => {
  it('recognizes the ofetch context thrown for an HTTP error', () => {
    expect(isHttpResponseContext({
      request: 'url',
      response: { status: 500 },
    })).toBe(true)
    expect(isHttpResponseContext({
      response: { status: 404 },
    })).toBe(true)
  })

  it('does not treat business or transport errors as HTTP contexts', () => {
    expect(isHttpResponseContext(new Error(JSON.stringify({ errcode: 20 })))).toBe(false)
    expect(isHttpResponseContext(new TypeError('Failed to fetch'))).toBe(false)
    expect(isHttpResponseContext(undefined)).toBe(false)
  })
})
