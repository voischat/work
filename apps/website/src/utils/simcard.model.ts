export interface SimCard {
  iccid: string
  expiryDate: string
  product: string
  imei: string
  userNum: string
  userNick: string
}

export interface CreatedRenewOrder {
  orderNo: string
  amountFen: number
  currency: string
  productDesc: string
  productId: string
  productName: string
}

export interface NativeOrder {
  orderNo: string
  tradeNo: string
  codeUrl: string
}

export interface RenewOrder {
  orderNo: string
  iccid: string
  amountFen: number
  status: number
  chargeStatus: number
  orderDesc: string
  created: string
}

export type TerminalPaymentStatus = 2 | 3 | 4 | 5

export const SIMCARD_ENDPOINTS = {
  simcardList: 'corp/simcard/get-simcard-list',
  renewOrderList: 'corp/simcard/get-renew-order-list',
  allRenewOrders: 'corp/simcard/get-all-renew-order',
  renewOrder: 'corp/simcard/get-renew-order',
  searchSimcard: 'corp/simcard/search-simcard',
  createRenewOrder: 'corp/simcard/create-renew-order',
  createNativeOrder: 'pay/create-wechat-native-order',
} as const

export const PAGE_SIZE = 10
export const BULK_PAGE_SIZE = 100
export const SIMCARD_TYPES = [0, 1, 2] as const
export const SIMCARD_PKG_NAME = 'com.voistech.weila'
export const WECHAT_APP_ID = 'wx0c0afa2ad405930d'
export const NATIVE_ORDER_LIFETIME = 10
export const RENEW_POLL_INTERVAL_MS = 2000
export const RENEW_POLL_LIMIT = 150

export type RenewalState
  = | { kind: 'idle' }
    | { kind: 'creating', card: SimCard }
    | { kind: 'paying', card: SimCard, order: CreatedRenewOrder }
    | { kind: 'awaiting', card: SimCard, order: CreatedRenewOrder, native: NativeOrder, ticks: number }
    | { kind: 'paid_processing', card: SimCard, order: CreatedRenewOrder, ticks: number }
    | { kind: 'paid_done', card: SimCard, order: CreatedRenewOrder }
    | { kind: 'closed', card: SimCard, order: CreatedRenewOrder, status: TerminalPaymentStatus }
    | { kind: 'failed', card: SimCard, stage: 'create' | 'pay' | 'order', message?: string }
    | { kind: 'timed_out', card: SimCard, order: CreatedRenewOrder }

export type RenewalEvent
  = | { type: 'START', card: SimCard }
    | { type: 'CREATE_OK', order: CreatedRenewOrder }
    | { type: 'CREATE_ERR', message: string }
    | { type: 'PAY_OK', native: NativeOrder }
    | { type: 'PAY_ERR', message: string }
    | { type: 'ORDER', order?: RenewOrder }
    | { type: 'TICK' }
    | { type: 'CLOSE' }

export function renew(state: RenewalState, event: RenewalEvent): RenewalState {
  switch (event.type) {
    case 'START':
      return state.kind === 'idle'
        ? { kind: 'creating', card: event.card }
        : state
    case 'CREATE_OK':
      return state.kind === 'creating'
        ? { kind: 'paying', card: state.card, order: event.order }
        : state
    case 'CREATE_ERR':
      return state.kind === 'creating'
        ? {
            kind: 'failed',
            card: state.card,
            stage: 'create',
            message: event.message,
          }
        : state
    case 'PAY_OK':
      return state.kind === 'paying'
        ? {
            kind: 'awaiting',
            card: state.card,
            order: state.order,
            native: event.native,
            ticks: 0,
          }
        : state
    case 'PAY_ERR':
      return state.kind === 'paying'
        ? {
            kind: 'failed',
            card: state.card,
            stage: 'pay',
            message: event.message,
          }
        : state
    case 'ORDER':
      return applyOrder(state, event.order)
    case 'TICK':
      return applyTick(state)
    case 'CLOSE':
      return { kind: 'idle' }
  }
}

export function isPolling(state: RenewalState): boolean {
  return state.kind === 'awaiting' || state.kind === 'paid_processing'
}

export function isBusy(state: RenewalState): boolean {
  return state.kind === 'creating' || state.kind === 'paying'
}

function isTerminalPaymentStatus(status: number): status is TerminalPaymentStatus {
  return status === 2 || status === 3 || status === 4 || status === 5
}

function applyOrder(state: RenewalState, row: RenewOrder | undefined): RenewalState {
  if (state.kind !== 'awaiting' && state.kind !== 'paid_processing')
    return state
  if (!row || row.orderNo !== state.order.orderNo)
    return state

  if (row.status === 1 && row.chargeStatus === 1)
    return { kind: 'paid_done', card: state.card, order: state.order }

  if (row.status === 1 && row.chargeStatus === 0) {
    return state.kind === 'paid_processing'
      ? state
      : {
          kind: 'paid_processing',
          card: state.card,
          order: state.order,
          ticks: state.ticks,
        }
  }

  if (isTerminalPaymentStatus(row.status) && row.chargeStatus === 0) {
    return {
      kind: 'closed',
      card: state.card,
      order: state.order,
      status: row.status,
    }
  }

  if (row.status === 0 && row.chargeStatus === 0 && state.kind === 'awaiting')
    return state

  return { kind: 'failed', card: state.card, stage: 'order' }
}

function applyTick(state: RenewalState): RenewalState {
  if (state.kind !== 'awaiting' && state.kind !== 'paid_processing')
    return state

  const ticks = state.ticks + 1

  if (ticks >= RENEW_POLL_LIMIT)
    return { kind: 'timed_out', card: state.card, order: state.order }

  return { ...state, ticks }
}
