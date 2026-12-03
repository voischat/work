import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Plugin } from 'vite'

const SIMCARD_LIST = '/v2/corp/simcard/get-simcard-list'
const RENEW_ORDER_LIST = '/v2/corp/simcard/get-renew-order-list'
const ALL_RENEW_ORDERS = '/v2/corp/simcard/get-all-renew-order'
const RENEW_ORDER = '/v2/corp/simcard/get-renew-order'
const SEARCH_SIMCARD = '/v2/corp/simcard/search-simcard'
const CREATE_RENEW = '/v2/corp/simcard/create-renew-order'
const CREATE_NATIVE = '/v2/pay/create-wechat-native-order'
const RESET = '/__simcard-mock/reset'

const PRODUCT_ID = 'com.voistech.weila.simcard.renew.year'
const PRODUCT_NAME = '流量卡续费一年'
const AMOUNT_FEN = 3600
const DELAY_MS = 300
const DAY_MS = 86_400_000

type Outcome
  = | 'paid'
    | 'charge_later'
    | 'closed'
    | 'never'
    | 'not_weila'
    | 'over_half_year'

interface MockCard {
  imsi: string
  iccid: string
  expiry_date: string
  product: string
  imei: string
  user_num: string
  user_nick: string
  outcome: Outcome
}

interface MockOrder {
  order_no: string
  amount: number
  status: number
  charge_status: number
  order_desc: string
  iccid: string
  created: string
  polls?: number
  outcome?: Outcome
}

interface MockState {
  cards: MockCard[]
  orders: MockOrder[]
  sequence: number
}

interface Page<T> {
  count: number
  items: T[]
}

const MOCKED_ROUTES = [
  SIMCARD_LIST,
  RENEW_ORDER_LIST,
  ALL_RENEW_ORDERS,
  RENEW_ORDER,
  SEARCH_SIMCARD,
  CREATE_RENEW,
  CREATE_NATIVE,
]

const SEED_STATUSES: [number, number][] = [
  [1, 1],
  [1, 0],
  [0, 0],
  [2, 0],
]

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function formatDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function day(offset: number): string {
  return formatDate(new Date(Date.now() + offset * DAY_MS))
}

function monthEnd(): string {
  const now = new Date()
  return formatDate(new Date(now.getFullYear(), now.getMonth() + 1, 0))
}

function stamp(): string {
  const date = new Date()
  return `${formatDate(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function parseDay(value: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match)
    return undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime())
    ? undefined
    : date
}

function today(): Date {
  const now = new Date()
  return new Date(now.getFullYear(), now.getMonth(), now.getDate())
}

function iccidOf(seq: number): string {
  return `89861125200080${String(seq).padStart(4, '0')}`
}

function card(seq: number, expiry: string, product: string, userNick: string, outcome: Outcome): MockCard {
  return {
    imsi: `4601138949773${pad(seq)}`,
    iccid: iccidOf(seq),
    expiry_date: expiry,
    product,
    imei: `8638330869876${pad(seq)}`,
    user_num: `3000000102${pad(seq)}`,
    user_nick: userNick,
    outcome,
  }
}

function seedOrder(seq: number, cardSeq: number, daysAgo: number, status: number, chargeStatus: number): MockOrder {
  return {
    order_no: `WSMMOCK2026${String(seq).padStart(4, '0')}`,
    amount: AMOUNT_FEN,
    status,
    charge_status: chargeStatus,
    order_desc: PRODUCT_NAME,
    iccid: iccidOf(cardSeq),
    created: `${day(-daysAgo)} 10:${pad(seq)}:00`,
  }
}

function seed(): MockState {
  return {
    cards: [
      card(1, day(-1), 'CF03', '张三', 'paid'),
      card(2, day(0), 'CF02S', '李四', 'paid'),
      card(3, monthEnd(), 'CF03', '王五', 'paid'),
      card(4, day(220), 'CF03S', '赵六', 'over_half_year'),
      card(5, day(45), 'CF03', '钱七', 'closed'),
      card(6, day(200), 'CF02S', '孙八', 'charge_later'),
      card(7, '2027-13-40', 'CF03', '周九', 'not_weila'),
      card(8, day(60), 'CF03S', '吴十', 'never'),
      ...Array.from({ length: 18 }, (_, index) => {
        const seq = index + 9
        const product = ['CF02S', 'CF03', 'CF03S'][index % 3]
        return card(seq, day(230 + index * 10), product, `测试${pad(seq)}`, 'paid')
      }),
    ],
    orders: Array.from({ length: 14 }, (_, index) => {
      const [status, chargeStatus] = SEED_STATUSES[index % SEED_STATUSES.length]
      return seedOrder(index + 1, 101 + (index % 6), 15 - index, status, chargeStatus)
    }),
    sequence: 14,
  }
}

let state = seed()

function ok(data: unknown) {
  return { errcode: 0, errmsg: '请求成功', data }
}

function fail(errcode: number, errmsg: string) {
  return { errcode, errmsg, data: null }
}

function toCardDto(item: MockCard) {
  return {
    imsi: item.imsi,
    iccid: item.iccid,
    expiry_date: item.expiry_date,
    recharge: true,
    product: item.product,
    imei: item.imei,
    user_num: item.user_num,
    user_nick: item.user_nick,
  }
}

function toOrderDto(item: MockOrder) {
  return {
    amount: item.amount,
    status: item.status,
    charge_status: item.charge_status,
    order_no: item.order_no,
    order_desc: item.order_desc,
    iccid: item.iccid,
    created: item.created,
  }
}

function advance(item: MockOrder): void {
  if (item.outcome === undefined || item.polls === undefined)
    return
  item.polls += 1
  if (item.outcome === 'paid' && item.polls >= 2) {
    item.status = 1
    item.charge_status = 1
  }
  else if (item.outcome === 'charge_later' && item.polls >= 2) {
    item.status = 1
    if (item.polls >= 4)
      item.charge_status = 1
  }
  else if (item.outcome === 'closed' && item.polls >= 2) {
    item.status = 2
  }
}

function settle(): void {
  state.orders.forEach(advance)
  state.cards = state.cards.filter(
    card => !state.orders.some(order => order.iccid === card.iccid && order.status === 1 && order.charge_status === 1),
  )
}

function sortedCards(): MockCard[] {
  return [...state.cards].sort((left, right) => {
    const first = parseDay(left.expiry_date)
    const second = parseDay(right.expiry_date)
    if (first === undefined && second === undefined)
      return 0
    if (first === undefined)
      return 1
    if (second === undefined)
      return -1
    return first.getTime() - second.getTime()
  })
}

function sortedOrders(): MockOrder[] {
  return [...state.orders].sort((left, right) => right.created.localeCompare(left.created))
}

function expiryType(expiry: string, now: Date): number {
  const date = parseDay(expiry)
  if (!date)
    return 0
  if (date.getTime() < now.getTime())
    return 2
  if (date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth())
    return 1
  return 0
}

function matchesType(item: MockCard, type: unknown): boolean {
  const kind = expiryType(item.expiry_date, today())
  if (type === 1)
    return kind === 1
  if (type === 2)
    return kind === 2
  return true
}

function paginate<T>(items: T[], query: URLSearchParams): Page<T> {
  const count = items.length
  const size = Number(query.get('size') ?? 0)
  const page = Number(query.get('page') ?? 0)
  if (!Number.isInteger(size) || size <= 0 || !Number.isInteger(page) || page < 0)
    return { count, items }
  return {
    count,
    items: items.slice(page * size, page * size + size),
  }
}

function listSimcards(query: URLSearchParams, body: Record<string, unknown>) {
  settle()
  const page = paginate(sortedCards().filter(item => matchesType(item, body.type)).map(toCardDto), query)
  return ok({ count: page.count, simcards: page.items })
}

function listRenewOrders(query: URLSearchParams) {
  settle()
  const page = paginate(sortedOrders().map(toOrderDto), query)
  return ok({ count: page.count, orders: page.items })
}

function listAllRenewOrders() {
  settle()
  return ok({
    orders: sortedOrders().map(toOrderDto),
  })
}

function getRenewOrder(body: Record<string, unknown>) {
  settle()
  const item = state.orders.find(order => order.order_no === body.order_no)
  return item
    ? ok({
        order: toOrderDto(item),
      })
    : fail(1024, '订单不存在')
}

function searchSimcard(body: Record<string, unknown>) {
  settle()
  const key = String(body.key ?? '').trim()
  const hits = sortedCards().filter(item => item.imsi === key || item.iccid === key || item.imei === key)
  return ok({
    simcards: hits.map(toCardDto),
  })
}

function createRenewOrder(body: Record<string, unknown>) {
  const item = state.cards.find(card => card.iccid === body.iccid)
  if (!item || item.outcome === 'not_weila')
    return fail(42011, '非微喇SIM卡,有疑问请联系淘宝客服')
  if (item.outcome === 'over_half_year')
    return fail(42012, 'SIM卡有效期超过半年,暂不支持续费')
  state.sequence += 1
  const orderNo = `WSMMOCK${String(Date.now()).slice(-10)}${state.sequence}`
  state.orders.unshift({
    order_no: orderNo,
    amount: AMOUNT_FEN,
    status: 0,
    charge_status: 0,
    order_desc: PRODUCT_NAME,
    iccid: item.iccid,
    created: stamp(),
    polls: 0,
    outcome: item.outcome,
  })
  return ok({
    amount: AMOUNT_FEN,
    currency: 'CNY',
    order_no: orderNo,
    product_desc: PRODUCT_NAME,
    product_id: PRODUCT_ID,
    product_name: PRODUCT_NAME,
  })
}

function createNativeOrder(body: Record<string, unknown>) {
  const item = state.orders.find(order => order.order_no === body.order_no)
  if (!item)
    return fail(10140, '商品不存在')
  return ok({
    order_no: item.order_no,
    trade_no: `WSMPMOCK${String(state.sequence).padStart(6, '0')}`,
    code_url: `weixin://wxpay/bizpayurl?pr=MOCK${String(state.sequence).padStart(6, '0')}`,
  })
}

function dispatch(route: string, query: URLSearchParams, body: Record<string, unknown>): unknown {
  if (route === RESET) {
    state = seed()
    return ok({ reset: true })
  }
  switch (route) {
    case SIMCARD_LIST:
      return listSimcards(query, body)
    case RENEW_ORDER_LIST:
      return listRenewOrders(query)
    case ALL_RENEW_ORDERS:
      return listAllRenewOrders()
    case RENEW_ORDER:
      return getRenewOrder(body)
    case SEARCH_SIMCARD:
      return searchSimcard(body)
    case CREATE_RENEW:
      return createRenewOrder(body)
    case CREATE_NATIVE:
      return createNativeOrder(body)
  }
  return fail(404, 'page not found')
}

function isMocked(route: string): boolean {
  return route === RESET || MOCKED_ROUTES.includes(route)
}

function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.setEncoding('utf8')
    req.on('data', (chunk: string) => {
      raw += chunk
    })
    req.on('end', () => {
      try {
        const parsed: unknown = JSON.parse(raw || '{}')
        resolve(parsed && typeof parsed === 'object'
          ? parsed as Record<string, unknown>
          : {})
      }
      catch {
        resolve({})
      }
    })
    req.on('error', reject)
  })
}

function send(res: ServerResponse, payload: unknown): void {
  setTimeout(() => {
    res.statusCode = 200
    res.setHeader('content-type', 'application/json; charset=utf-8')
    res.end(JSON.stringify(payload))
  }, DELAY_MS)
}

export function simcardMockPlugin(): Plugin {
  return {
    name: 'weila-simcard-mock',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://simcard.mock')
        if (req.method !== 'POST' || !isMocked(url.pathname)) {
          next()
          return
        }
        server.config.logger.info(`[simcard-mock] POST ${url.pathname}${url.search}`)
        readBody(req)
          .then(body => send(res, dispatch(url.pathname, url.searchParams, body)))
          .catch(() => send(res, fail(20, '参数错误')))
      })
    },
  }
}
