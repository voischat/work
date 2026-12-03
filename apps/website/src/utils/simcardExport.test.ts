import type { RenewOrder, SimCard } from './simcard.model'
import type { SheetColumn } from './simcardExport'
import { describe, expect, it, vi } from 'vitest'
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
  it('keeps the iccid and imei as strings in column order', () => {
    const [row] = cardRows([CARD])

    expect(row).toEqual([
      '89860000000000000001',
      '2027-01-01',
      'CF03',
      '860000000000001',
      '70015888',
      'tester',
    ])
    expect(typeof row[0]).toBe('string')
    expect(typeof row[3]).toBe('string')
  })
})

describe('orderRows', () => {
  it('converts fen to yuan and applies both label functions', () => {
    const pay = vi.fn(() => '已支付')
    const charge = vi.fn(() => '已充值')
    const [row] = orderRows([ORDER], { pay, charge })

    expect(row).toEqual([
      'RENEW-1',
      '89860000000000000001',
      36,
      '已支付',
      '已充值',
      '流量卡续费',
      '2026-12-02 10:00:00',
    ])
    expect(pay).toHaveBeenCalledWith(1)
    expect(charge).toHaveBeenCalledWith(1)
  })

  it('converts one fen to 0.01 yuan', () => {
    const [row] = orderRows([
      { ...ORDER, amountFen: 1 },
    ], {
      pay: () => 'pay',
      charge: () => 'charge',
    })

    expect(row[2]).toBe(0.01)
  })
})

describe('exportFileName', () => {
  it('appends the local date to the label', () => {
    expect(exportFileName('流量卡', new Date(2026, 11, 2))).toBe('流量卡-2026-12-02.xlsx')
    expect(exportFileName('流量卡', new Date(2026, 0, 5))).toBe('流量卡-2026-01-05.xlsx')
  })
})

describe('buildSheet', () => {
  it('puts the header row first and types every data cell', () => {
    const sheet = buildSheet(COLUMNS, [
      ['89860000000000000001', 36],
    ])

    expect(sheet).toHaveLength(2)
    expect(sheet[0]).toEqual([
      { value: 'ICCID', type: String, fontWeight: 'bold' },
      { value: 'IMEI', type: String, fontWeight: 'bold' },
    ])
    expect(sheet[1]).toEqual([
      { value: '89860000000000000001', type: String },
      { value: 36, type: Number, format: '0.00' },
    ])
  })

  it('returns only the header row when there are no data rows', () => {
    const sheet = buildSheet(COLUMNS, [])

    expect(sheet).toHaveLength(1)
    expect(sheet[0]).toHaveLength(2)
  })
})
