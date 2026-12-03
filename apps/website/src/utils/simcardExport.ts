import type { CellObject, Row, SheetData } from 'write-excel-file/browser'
import type { RenewOrder, SimCard } from './simcard.model'

export interface SheetColumn {
  header: string
  width: number
}

export type SheetValue = string | number

export interface StatusLabels {
  pay: (status: number) => string
  charge: (status: number) => string
}

export function cardRows(cards: SimCard[]): SheetValue[][] {
  return cards.map(card => [
    card.iccid,
    card.expiryDate,
    card.product,
    card.imei,
    card.userNum,
    card.userNick,
  ])
}

export function orderRows(orders: RenewOrder[], labels: StatusLabels): SheetValue[][] {
  return orders.map(order => [
    order.orderNo,
    order.iccid,
    order.amountFen / 100,
    labels.pay(order.status),
    labels.charge(order.chargeStatus),
    order.orderDesc,
    order.created,
  ])
}

export function exportFileName(label: string, today: Date): string {
  const month = String(today.getMonth() + 1).padStart(2, '0')
  const day = String(today.getDate()).padStart(2, '0')

  return `${label}-${today.getFullYear()}-${month}-${day}.xlsx`
}

export function buildSheet(columns: SheetColumn[], rows: SheetValue[][]): SheetData {
  const header: Row = columns.map(column => ({
    value: column.header,
    type: String,
    fontWeight: 'bold',
  }))

  return [
    header,
    ...rows.map(row => row.map(toCell)),
  ]
}

export async function exportSheet(
  fileName: string,
  sheetName: string,
  columns: SheetColumn[],
  rows: SheetValue[][],
): Promise<void> {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')

  await writeXlsxFile(buildSheet(columns, rows), {
    sheet: sheetName,
    columns: columns.map(column => ({ width: column.width })),
  }).toFile(fileName)
}

function toCell(value: SheetValue): CellObject {
  if (typeof value === 'number')
    return { value, type: Number, format: '0.00' }

  return { value, type: String }
}
