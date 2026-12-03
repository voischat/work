import { describe, expect, it } from 'vitest'
import {
  chargeStatusKey,
  formatFen,
  isExpiredCard,
  payStatusKey,
  renewOrderListUrl,
  simcardListUrl,
} from './simcard'

const PAY_FALLBACK = 'simcard.pay-status.unknown'
const CHARGE_FALLBACK = 'simcard.charge-status.unknown'
const SIMCARD_LIST = 'corp/simcard/get-simcard-list'
const RENEW_ORDER_LIST = 'corp/simcard/get-renew-order-list'

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function isoDay(today: Date, offset: number): string {
  const date = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() + offset))

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`
}

describe('formatFen renders cents as yuan with two decimals', () => {
  it('matches the division oracle for every integer in the range', () => {
    for (let amount = -1000; amount <= 1000; amount++)
      expect(formatFen(amount), `formatFen(${amount})`).toBe((amount / 100).toFixed(2))
  })

  it('formats zero, negatives and large amounts with concrete strings', () => {
    const cases: Array<[number, string]> = [
      [0, '0.00'],
      [1, '0.01'],
      [5, '0.05'],
      [99, '0.99'],
      [100, '1.00'],
      [101, '1.01'],
      [3600, '36.00'],
      [-1, '-0.01'],
      [-100, '-1.00'],
      [-3600, '-36.00'],
      [123456, '1234.56'],
      [-123456, '-1234.56'],
      [1_000_000_000, '10000000.00'],
    ]

    for (const [amount, expected] of cases)
      expect(formatFen(amount), `formatFen(${amount})`).toBe(expected)
  })
})

describe('isExpiredCard is a total order around the expiry boundary', () => {
  const todays = [
    new Date(2026, 11, 2),
    new Date(2026, 0, 1),
    new Date(2028, 1, 29),
  ]

  it('marks only days before today as expired, for every offset', () => {
    for (const today of todays) {
      for (let offset = -5; offset <= 5; offset++) {
        const expiryDate = isoDay(today, offset)
        expect(isExpiredCard(expiryDate, today), `${expiryDate} today ${isoDay(today, 0)}`).toBe(offset < 0)
      }
    }
  })

  it('is non-increasing: once a date is not expired, every later date is not expired', () => {
    for (const today of todays) {
      const results = Array.from({ length: 11 }, (_, index) => isExpiredCard(isoDay(today, index - 5), today))

      expect(results.filter(Boolean).length, `today ${isoDay(today, 0)}`).toBe(5)
      for (let offset = -5; offset <= 5; offset++)
        expect(results[offset + 5], `offset ${offset}`).toBe(offset < 0)
    }
  })

  it('returns false for empty and malformed dates', () => {
    const today = new Date(2026, 11, 2)
    const malformed = [
      '',
      'not-a-date',
      '2026-02-31',
      '2026-13-01',
      '2026-00-10',
      '2026-1-1',
      ' 2026-12-01',
      '2026-12-01 ',
      '2026-12-01T00:00:00',
      '20261201',
      '2026-12-001',
    ]

    for (const value of malformed)
      expect(isExpiredCard(value, today), JSON.stringify(value)).toBe(false)
  })

  it('orders the far past as expired and the far future as live', () => {
    const today = new Date(2026, 11, 2)

    expect(isExpiredCard('1970-01-01', today)).toBe(true)
    expect(isExpiredCard('9999-12-31', today)).toBe(false)
  })
})

describe('known status maps stay distinct and unknown statuses fall back', () => {
  it('maps every known payment status to its own key', () => {
    const keys = [0, 1, 2, 3, 4, 5].map(payStatusKey)

    expect(new Set(keys).size).toBe(6)
    for (const key of keys) {
      expect(key).not.toBe(PAY_FALLBACK)
      expect(typeof key).toBe('string')
    }
  })

  it('maps every known charge status to its own key', () => {
    const keys = [0, 1].map(chargeStatusKey)

    expect(new Set(keys).size).toBe(2)
    for (const key of keys) {
      expect(key).not.toBe(CHARGE_FALLBACK)
      expect(typeof key).toBe('string')
    }
  })

  it('falls back for unknown payment statuses without throwing', () => {
    for (const status of [
      -1,
      6,
      7,
      1.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
    ])
      expect(payStatusKey(status), `payStatusKey(${status})`).toBe(PAY_FALLBACK)
  })

  it('falls back for unknown charge statuses without throwing', () => {
    for (const status of [
      -1,
      2,
      3,
      0.5,
      Number.NaN,
      Number.POSITIVE_INFINITY,
    ])
      expect(chargeStatusKey(status), `chargeStatusKey(${status})`).toBe(CHARGE_FALLBACK)
  })
})

describe('list URLs encode page and size exactly', () => {
  it('encodes every generated page and size once', () => {
    for (let page = 0; page <= 99; page += 9) {
      for (const size of [1, 10, 100, 200]) {
        for (const build of [simcardListUrl, renewOrderListUrl]) {
          const url = build(page, size)
          const parsed = new URL(url, 'https://api.example.com/')
          const expectedBase = build === simcardListUrl
            ? SIMCARD_LIST
            : RENEW_ORDER_LIST

          expect(url.startsWith(`${expectedBase}?`), `${build.name}(${page}, ${size})`).toBe(true)
          expect(parsed.searchParams.get('page')).toBe(String(page))
          expect(parsed.searchParams.get('size')).toBe(String(size))
          expect([
            ...parsed.searchParams.keys(),
          ].sort()).toEqual(['page', 'size'])
        }
      }
    }
  })
})
