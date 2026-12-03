import type { CreatedRenewOrder, NativeOrder, RenewOrder, SimCard } from './simcard.model'
import type { CreatedRenewOrderDto, NativeOrderDto, RenewOrderDto, SimCardDto } from '~/api/simcard'
import { NATIVE_ORDER_LIFETIME, SIMCARD_ENDPOINTS, SIMCARD_PKG_NAME, WECHAT_APP_ID } from './simcard.model'

export function toSimCard(dto: SimCardDto): SimCard {
  return {
    iccid: dto.iccid,
    expiryDate: dto.expiry_date,
    product: dto.product,
    imei: dto.imei,
    userNum: dto.user_num,
    userNick: dto.user_nick,
  }
}

export function toRenewOrder(dto: RenewOrderDto): RenewOrder {
  return {
    orderNo: dto.order_no,
    iccid: dto.iccid,
    amountFen: dto.amount,
    status: dto.status,
    chargeStatus: dto.charge_status,
    orderDesc: dto.order_desc,
    created: dto.created,
  }
}

export function toCreatedRenewOrder(dto: CreatedRenewOrderDto): CreatedRenewOrder {
  return {
    orderNo: dto.order_no,
    amountFen: dto.amount,
    currency: dto.currency,
    productDesc: dto.product_desc,
    productId: dto.product_id,
    productName: dto.product_name,
  }
}

export function toNativeOrder(dto: NativeOrderDto): NativeOrder {
  return {
    orderNo: dto.order_no,
    tradeNo: dto.trade_no,
    codeUrl: dto.code_url,
  }
}

export function formatFen(amount: number): string {
  return (amount / 100).toFixed(2)
}

export function isExpiredCard(expiryDate: string, today: Date): boolean {
  const expiry = parseDay(expiryDate)

  if (expiry === undefined)
    return false

  return expiry < dayNumber(today.getFullYear(), today.getMonth() + 1, today.getDate())
}

export function simcardListUrl(page: number, size: number): string {
  return `${SIMCARD_ENDPOINTS.simcardList}?page=${page}&size=${size}`
}

export function renewOrderListUrl(page: number, size: number): string {
  return `${SIMCARD_ENDPOINTS.renewOrderList}?page=${page}&size=${size}`
}

export async function collectAllPages<T>(
  fetchPage: (page: number) => Promise<{ count: number, items: T[] }>,
): Promise<T[]> {
  const items: T[] = []
  let page = 0

  while (true) {
    const result = await fetchPage(page)
    items.push(...result.items)

    if (!result.items.length || items.length >= result.count)
      return items

    page += 1
  }
}

const PAY_STATUS_KEYS: Record<number, string> = {
  0: 'simcard.pay-status.unpaid',
  1: 'simcard.pay-status.paid',
  2: 'simcard.pay-status.closed',
  3: 'simcard.pay-status.expired',
  4: 'simcard.pay-status.timeout',
  5: 'simcard.pay-status.error',
}

const CHARGE_STATUS_KEYS: Record<number, string> = {
  0: 'simcard.charge-status.uncharged',
  1: 'simcard.charge-status.charged',
}

export function payStatusKey(status: number): string {
  return PAY_STATUS_KEYS[status] ?? 'simcard.pay-status.unknown'
}

export function chargeStatusKey(chargeStatus: number): string {
  return CHARGE_STATUS_KEYS[chargeStatus] ?? 'simcard.charge-status.unknown'
}

export function readErrorMessage(error: unknown): string {
  if (!error || typeof error !== 'object')
    return ''

  const message = (error as { message?: unknown }).message

  if (typeof message !== 'string')
    return ''

  try {
    const parsed: unknown = JSON.parse(message)

    if (parsed && typeof parsed === 'object') {
      const errmsg = (parsed as { errmsg?: unknown }).errmsg

      if (typeof errmsg === 'string')
        return errmsg
    }
  }
  catch {
    return ''
  }

  return ''
}

export function buildCreateRenewOrderBody(card: SimCard): { iccid: string, pkg_name: string } {
  return {
    iccid: card.iccid,
    pkg_name: SIMCARD_PKG_NAME,
  }
}

export function buildNativeOrderBody(order: CreatedRenewOrder): {
  app_id: string
  order_no: string
  product_id: string
  lifetime: number
} {
  return {
    app_id: WECHAT_APP_ID,
    order_no: order.orderNo,
    product_id: order.productId,
    lifetime: NATIVE_ORDER_LIFETIME,
  }
}

function parseDay(value: string): number | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)

  if (!match)
    return undefined

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const stamp = Date.UTC(year, month - 1, day)
  const date = new Date(stamp)

  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day)
    return undefined

  return stamp
}

function dayNumber(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day)
}
