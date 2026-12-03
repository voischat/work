import type { CreatedRenewOrderDto, NativeOrderDto, RenewOrderDto, SimCardDto } from '~/api/simcard'
import { describe, expect, it } from 'vitest'
import {
  buildCreateRenewOrderBody,
  buildNativeOrderBody,
  chargeStatusKey,
  collectAllPages,
  formatFen,
  isExpiredCard,
  payStatusKey,
  readErrorMessage,
  renewOrderListUrl,
  simcardListUrl,
  toCreatedRenewOrder,
  toNativeOrder,
  toRenewOrder,
  toSimCard,
} from './simcard'

const CARD_DTO: SimCardDto = {
  imsi: '460000000000001',
  iccid: '89860000000000000001',
  expiry_date: '2027-01-01',
  recharge: false,
  product: 'CF03',
  imei: '860000000000001',
  user_num: '70015888',
  user_nick: 'tester',
}

const ORDER_DTO: RenewOrderDto = {
  amount: 3600,
  status: 1,
  charge_status: 1,
  order_no: 'RENEW-1',
  order_desc: '流量卡续费',
  iccid: CARD_DTO.iccid,
  created: '2026-12-02 10:00:00',
}

const CREATED_DTO: CreatedRenewOrderDto = {
  amount: 3600,
  currency: 'CNY',
  order_no: 'RENEW-1',
  product_desc: '流量卡年包',
  product_id: 'pkg-1',
  product_name: '年包',
}

const NATIVE_DTO: NativeOrderDto = {
  order_no: 'RENEW-1',
  trade_no: 'TRADE-1',
  code_url: 'weixin://wxpay/bizpayurl?pr=test',
}

const TODAY = new Date(2026, 11, 2)

describe('dto mappers', () => {
  it('maps a sim card to the domain model', () => {
    expect(toSimCard(CARD_DTO)).toEqual({
      iccid: '89860000000000000001',
      expiryDate: '2027-01-01',
      product: 'CF03',
      imei: '860000000000001',
      userNum: '70015888',
      userNick: 'tester',
    })
  })

  it('maps a renew order to the domain model', () => {
    expect(toRenewOrder(ORDER_DTO)).toEqual({
      orderNo: 'RENEW-1',
      iccid: '89860000000000000001',
      amountFen: 3600,
      status: 1,
      chargeStatus: 1,
      orderDesc: '流量卡续费',
      created: '2026-12-02 10:00:00',
    })
  })

  it('maps a created renew order to the domain model', () => {
    expect(toCreatedRenewOrder(CREATED_DTO)).toEqual({
      orderNo: 'RENEW-1',
      amountFen: 3600,
      currency: 'CNY',
      productDesc: '流量卡年包',
      productId: 'pkg-1',
      productName: '年包',
    })
  })

  it('maps a native order to the domain model', () => {
    expect(toNativeOrder(NATIVE_DTO)).toEqual({
      orderNo: 'RENEW-1',
      tradeNo: 'TRADE-1',
      codeUrl: 'weixin://wxpay/bizpayurl?pr=test',
    })
  })
})

describe('formatFen', () => {
  it('formats fen as yuan with two decimals', () => {
    expect(formatFen(1)).toBe('0.01')
    expect(formatFen(3600)).toBe('36.00')
    expect(formatFen(0)).toBe('0.00')
  })
})

describe('isExpiredCard', () => {
  it('treats the day before today as expired', () => {
    expect(isExpiredCard('2026-12-01', TODAY)).toBe(true)
  })

  it('treats today and later dates as not expired', () => {
    expect(isExpiredCard('2026-12-02', TODAY)).toBe(false)
    expect(isExpiredCard('2026-12-03', TODAY)).toBe(false)
  })

  it('treats invalid dates as not expired', () => {
    expect(isExpiredCard('not-a-date', TODAY)).toBe(false)
    expect(isExpiredCard('2026-02-31', TODAY)).toBe(false)
    expect(isExpiredCard('', TODAY)).toBe(false)
  })
})

describe('list urls', () => {
  it('builds the card and order list urls', () => {
    expect(simcardListUrl(2, 10)).toBe('corp/simcard/get-simcard-list?page=2&size=10')
    expect(renewOrderListUrl(0, 10)).toBe('corp/simcard/get-renew-order-list?page=0&size=10')
  })
})

describe('collectAllPages', () => {
  it('follows pages until it has count items', async () => {
    const pages = [
      {
        count: 5,
        items: ['a', 'b'],
      },
      {
        count: 5,
        items: ['c', 'd'],
      },
      {
        count: 5,
        items: ['e'],
      },
    ]
    const requested: number[] = []
    const items = await collectAllPages(async (page) => {
      requested.push(page)
      return pages[page]
    })

    expect(items).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(requested).toEqual([0, 1, 2])
  })

  it('stops after one page when count is reached', async () => {
    const requested: number[] = []
    const items = await collectAllPages(async (page) => {
      requested.push(page)
      return {
        count: 2,
        items: ['a', 'b'],
      }
    })

    expect(items).toEqual(['a', 'b'])
    expect(requested).toEqual([0])
  })

  it('stops on an empty page when count is too large', async () => {
    const requested: number[] = []
    const items = await collectAllPages<string>(async (page) => {
      requested.push(page)
      return { count: 3, items: [] }
    })

    expect(items).toEqual([])
    expect(requested).toEqual([0])
  })

  it('keeps every row a too-small count would drop', async () => {
    const items = await collectAllPages(async () => ({
      count: 1,
      items: ['a', 'b', 'c'],
    }))

    expect(items).toEqual(['a', 'b', 'c'])
  })
})

describe('status keys', () => {
  it('maps every known payment status to its own key', () => {
    const keys = [0, 1, 2, 3, 4, 5].map(payStatusKey)

    expect(keys).toEqual([
      'simcard.pay-status.unpaid',
      'simcard.pay-status.paid',
      'simcard.pay-status.closed',
      'simcard.pay-status.expired',
      'simcard.pay-status.timeout',
      'simcard.pay-status.error',
    ])
    expect(new Set(keys).size).toBe(6)
  })

  it('maps unknown payment statuses to the fallback key', () => {
    expect(payStatusKey(6)).toBe('simcard.pay-status.unknown')
    expect(payStatusKey(-1)).toBe('simcard.pay-status.unknown')
  })

  it('maps charge statuses and falls back for unknown values', () => {
    expect(chargeStatusKey(0)).toBe('simcard.charge-status.uncharged')
    expect(chargeStatusKey(1)).toBe('simcard.charge-status.charged')
    expect(chargeStatusKey(2)).toBe('simcard.charge-status.unknown')
  })
})

describe('readErrorMessage', () => {
  it('extracts errmsg from a serialized business error', () => {
    const error = new Error(JSON.stringify({ errcode: 42012, errmsg: 'SIM卡有效期超过半年,暂不支持续费' }))

    expect(readErrorMessage(error)).toBe('SIM卡有效期超过半年,暂不支持续费')
  })

  it('returns an empty string when errmsg is absent', () => {
    expect(readErrorMessage(new Error('boom'))).toBe('')
    expect(readErrorMessage(new Error(JSON.stringify({ errcode: 31 })))).toBe('')
    expect(readErrorMessage(new Error(JSON.stringify({ errcode: 31, errmsg: 42 })))).toBe('')
  })

  it('returns an empty string for non-error values', () => {
    expect(readErrorMessage(undefined)).toBe('')
    expect(readErrorMessage(null)).toBe('')
    expect(readErrorMessage('boom')).toBe('')
    expect(readErrorMessage({ errmsg: 'boom' })).toBe('')
  })
})

describe('request body builders', () => {
  it('builds the create renew order body without pay_method', () => {
    const body = buildCreateRenewOrderBody(toSimCard(CARD_DTO))

    expect(body).toEqual({
      iccid: '89860000000000000001',
      pkg_name: 'com.voistech.weila',
    })
    expect(Object.keys(body).sort()).toEqual(['iccid', 'pkg_name'])
    expect('pay_method' in body).toBe(false)
  })

  it('builds the native order body from the created order', () => {
    const order = toCreatedRenewOrder(CREATED_DTO)
    const body = buildNativeOrderBody(order)

    expect(body).toEqual({
      app_id: 'wx0c0afa2ad405930d',
      order_no: 'RENEW-1',
      product_id: 'pkg-1',
      lifetime: 10,
    })
    expect(Object.keys(body).sort()).toEqual([
      'app_id',
      'lifetime',
      'order_no',
      'product_id',
    ])
  })
})
