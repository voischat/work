import axios from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { isHttpResponseContext, rethrowAxiosErrors } from './networkErrors'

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

describe('rethrowAxiosErrors', () => {
  it('reports a transport failure and rejects the caller with the same error', async () => {
    const transportError = new Error('Network Error')
    const instance = axios.create({
      adapter: () => Promise.reject(transportError),
    })
    const report = vi.fn(async (_error: unknown) => {})
    instance.interceptors.response.use(undefined, report)

    rethrowAxiosErrors(instance)

    await expect(instance.get('/session')).rejects.toBe(transportError)
    expect(report).toHaveBeenCalledTimes(1)
    expect(report).toHaveBeenCalledWith(transportError)
  })
})
