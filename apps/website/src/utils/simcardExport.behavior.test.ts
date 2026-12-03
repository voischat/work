import type { RenewOrder, SimCard } from './simcard.model'
import type { SheetColumn } from './simcardExport'
import { describe, expect, it } from 'vitest'
import { buildSheet, cardRows, exportFileName, orderRows } from './simcardExport'

const CARD: SimCard = {
  iccid: '89860000000000000001',
  expiryDate: '2027-01-01',
  product: 'CF03',
  imei: '860000000000001',
  userNum: '70015888',
  userNick: 'tester',
}

const ORDER: RenewOrder = {
  orderNo: 'RENEW-1',
  iccid: CARD.iccid,
  amountFen: 3600,
  status: 1,
  chargeStatus: 1,
  orderDesc: '流量卡续费',
  created: '2026-12-02 10:00:00',
}

const COLUMNS: SheetColumn[] = [
  { header: 'ICCID', width: 24 },
  { header: 'IMEI', width: 18 },
]

describe('cardRows', () => {
  it('matches the card row snapshot', () => {
    expect(cardRows([CARD])).toMatchSnapshot()
  })
})

describe('orderRows', () => {
  it('matches the order row snapshot', () => {
    const rows = orderRows([
      ORDER,
      { ...ORDER, amountFen: 1, orderNo: 'RENEW-2' },
    ], {
      pay: () => '已支付',
      charge: () => '已充值',
    })

    expect(rows).toMatchSnapshot()
  })
})

describe('exportFileName', () => {
  it('appends the local date to the label', () => {
    expect(exportFileName('流量卡', new Date(2026, 11, 2))).toBe('流量卡-2026-12-02.xlsx')
    expect(exportFileName('流量卡', new Date(2026, 0, 5))).toBe('流量卡-2026-01-05.xlsx')
  })
})

describe('buildSheet', () => {
  it('matches the sheet snapshot with data rows', () => {
    const sheet = buildSheet(COLUMNS, [
      ['89860000000000000001', 36],
    ])

    expect(JSON.parse(JSON.stringify(
      sheet,
      (_key, value) => typeof value === 'function'
        ? value.name
        : value,
    ))).toMatchSnapshot()
  })

  it('returns only the header row when there are no data rows', () => {
    expect(buildSheet(COLUMNS, [])).toMatchSnapshot()
  })
})
