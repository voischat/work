import { describe, expect, it } from 'vitest'
import { shouldRetryQuery } from './queryRetry'

const FAILURE_COUNTS = [0, 1, 2, 3, 4, 5]
const MAX_RETRIES = 3

interface ErrorCase {
  label: string
  error: unknown
  suppressible: boolean
}

const businessErrors: ErrorCase[] = [
  {
    label: 'errcode 20',
    error: new Error(JSON.stringify({ errcode: 20, errmsg: 'bad' })),
    suppressible: true,
  },
  {
    label: 'errcode 0',
    error: new Error(JSON.stringify({ errcode: 0 })),
    suppressible: true,
  },
  {
    label: 'errcode 42912',
    error: new Error(JSON.stringify({ errcode: 42912 })),
    suppressible: true,
  },
  {
    label: 'plain object errcode',
    error: {
      message: JSON.stringify({ errcode: 31 }),
    },
    suppressible: true,
  },
]

const httpErrors: ErrorCase[] = [
  {
    label: 'status 500',
    error: {
      response: { status: 500 },
    },
    suppressible: true,
  },
  {
    label: 'status 404',
    error: {
      response: { status: 404 },
    },
    suppressible: true,
  },
  {
    label: 'status 0',
    error: {
      response: { status: 0 },
    },
    suppressible: true,
  },
]

const retryableErrors: ErrorCase[] = [
  {
    label: 'transport',
    error: new TypeError('Failed to fetch'),
    suppressible: false,
  },
  {
    label: 'errcode string',
    error: new Error(JSON.stringify({ errcode: '20' })),
    suppressible: false,
  },
  {
    label: 'errcode-less json',
    error: new Error(JSON.stringify({ errmsg: 'bad' })),
    suppressible: false,
  },
  {
    label: 'truncated json',
    error: new Error('{"errcode":'),
    suppressible: false,
  },
  {
    label: 'string status',
    error: {
      response: { status: '500' },
    },
    suppressible: false,
  },
  { label: 'no message', error: {}, suppressible: false },
  { label: 'undefined', error: undefined, suppressible: false },
  { label: 'null', error: null, suppressible: false },
  { label: 'string', error: 'boom', suppressible: false },
]

describe('a business errcode is never retried', () => {
  it('returns false for every errcode and failure count', () => {
    for (const { label, error } of businessErrors) {
      for (const failCount of FAILURE_COUNTS)
        expect(shouldRetryQuery(failCount, error), `${label} attempt ${failCount}`).toBe(false)
    }
  })

  it('returns false even when the errcode looks like a transport sentinel', () => {
    for (const errcode of [-1, 0, 1, 99999])
      expect(shouldRetryQuery(0, new Error(JSON.stringify({ errcode }))), `errcode ${errcode}`).toBe(false)
  })
})

describe('a numeric HTTP status is never retried', () => {
  it('returns false for every status and failure count', () => {
    for (const { label, error } of httpErrors) {
      for (const failCount of FAILURE_COUNTS)
        expect(shouldRetryQuery(failCount, error), `${label} attempt ${failCount}`).toBe(false)
    }
  })

  it('does not suppress a non-numeric status', () => {
    for (const failCount of [0, 2]) {
      expect(shouldRetryQuery(failCount, {
        response: { status: '503' },
      }), `attempt ${failCount}`).toBe(true)
    }
  })
})

describe('a transport failure retries iff failureCount < 3', () => {
  it('allows exactly three retries across six attempts', () => {
    const results = FAILURE_COUNTS.map(failCount => shouldRetryQuery(failCount, new TypeError('Failed to fetch')))

    expect(results).toEqual([true, true, true, false, false, false])
    expect(results.filter(Boolean).length).toBe(MAX_RETRIES)
  })

  it('honours the same budget for every retryable error shape', () => {
    for (const { label, error } of retryableErrors) {
      for (const failCount of FAILURE_COUNTS)
        expect(shouldRetryQuery(failCount, error), `${label} attempt ${failCount}`).toBe(failCount < MAX_RETRIES)
    }
  })

  it('matches the requirement oracle for every representative error and count', () => {
    const all = [
      ...businessErrors,
      ...httpErrors,
      ...retryableErrors,
    ]

    for (const { label, error, suppressible } of all) {
      for (const failCount of FAILURE_COUNTS)
        expect(shouldRetryQuery(failCount, error), `${label} attempt ${failCount}`).toBe(!suppressible && failCount < MAX_RETRIES)
    }
  })
})
