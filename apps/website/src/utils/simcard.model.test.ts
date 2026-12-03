import type {
  CreatedRenewOrder,
  NativeOrder,
  RenewalEvent,
  RenewalState,
  RenewOrder,
  SimCard,
  TerminalPaymentStatus,
} from './simcard.model'
import { describe, expect, it } from 'vitest'
import { isPolling, renew, RENEW_POLL_LIMIT } from './simcard.model'

type Reducer = (state: RenewalState, event: RenewalEvent) => RenewalState

interface ExplorerNode {
  state: RenewalState
  path: RenewalEvent[]
}

interface ExplorerEdge {
  from: RenewalState
  event: RenewalEvent
  to: RenewalState
}

interface Exploration {
  nodes: Map<string, ExplorerNode>
  edges: ExplorerEdge[]
}

const CARD: SimCard = {
  iccid: '89860000000000000001',
  expiryDate: '2027-01-01',
  product: 'CF03',
  imei: '860000000000001',
  userNum: '70015888',
  userNick: 'tester',
}

const CREATED: CreatedRenewOrder = {
  orderNo: 'RENEW-1',
  amountFen: 3600,
  currency: 'CNY',
  productDesc: '流量卡续费',
  productId: 'pkg-1',
  productName: '年包',
}

const NATIVE: NativeOrder = {
  orderNo: 'RENEW-1',
  tradeNo: 'TRADE-1',
  codeUrl: 'weixin://wxpay/bizpayurl?pr=test',
}

const TERMINAL_STATUSES: TerminalPaymentStatus[] = [2, 3, 4, 5]
const KNOWN_STATUSES = [0, 1, 2, 3, 4, 5]
const KNOWN_CHARGES = [0, 1]
const UI_KINDS: RenewalState['kind'][] = [
  'idle',
  'creating',
  'paying',
  'awaiting',
  'paid_processing',
  'paid_done',
  'closed',
  'failed',
  'timed_out',
]
const PAID_KINDS: RenewalState['kind'][] = ['paid_processing', 'paid_done']
const MAX_DEPTH = 8

function orderRow(status: number, chargeStatus: number, orderNo = CREATED.orderNo): RenewOrder {
  return {
    orderNo,
    iccid: CARD.iccid,
    amountFen: 3600,
    status,
    chargeStatus,
    orderDesc: '续费',
    created: '2026-12-02 10:00:00',
  }
}

const ORDER_MATRIX = KNOWN_STATUSES.flatMap(status => KNOWN_CHARGES.map(chargeStatus => ({
  status,
  chargeStatus,
})))

const EVENTS: RenewalEvent[] = [
  { type: 'START', card: CARD },
  { type: 'CREATE_OK', order: CREATED },
  { type: 'CREATE_ERR', message: 'create failed' },
  { type: 'PAY_OK', native: NATIVE },
  { type: 'PAY_ERR', message: 'pay failed' },
  { type: 'CLOSE' },
  { type: 'ORDER' },
  {
    type: 'ORDER',
    order: orderRow(1, 1, 'OTHER-ORDER'),
  },
  {
    type: 'ORDER',
    order: orderRow(0, 0, 'OTHER-ORDER'),
  },
  ...ORDER_MATRIX.map(({ status, chargeStatus }) => ({
    type: 'ORDER' as const,
    order: orderRow(status, chargeStatus),
  })),
  {
    type: 'ORDER',
    order: orderRow(6, 0),
  },
  {
    type: 'ORDER',
    order: orderRow(6, 1),
  },
]

const UNKNOWN_CASES = [
  { status: 6, chargeStatus: 0 },
  { status: 6, chargeStatus: 1 },
  { status: -1, chargeStatus: 0 },
  { status: 0, chargeStatus: 2 },
  { status: 1, chargeStatus: 2 },
  { status: 3, chargeStatus: 2 },
]

function stateKey(state: RenewalState): string {
  return JSON.stringify(state)
}

function explore(reducer: Reducer): Exploration {
  const nodes = new Map<string, ExplorerNode>()
  const edges: ExplorerEdge[] = []
  const start: ExplorerNode = {
    state: { kind: 'idle' },
    path: [],
  }
  const queue: ExplorerNode[] = [start]

  nodes.set(stateKey(start.state), start)

  for (let cursor = 0; cursor < queue.length; cursor += 1) {
    const node = queue[cursor]

    if (node.path.length >= MAX_DEPTH)
      continue

    for (const event of EVENTS) {
      const next = reducer(node.state, event)

      edges.push({ from: node.state, event, to: next })

      const key = stateKey(next)

      if (nodes.has(key))
        continue

      const child: ExplorerNode = {
        state: next,
        path: [...node.path, event],
      }

      nodes.set(key, child)
      queue.push(child)
    }
  }

  return { nodes, edges }
}

function eventLabel(event: RenewalEvent): string {
  if (event.type !== 'ORDER')
    return event.type

  if (!event.order)
    return 'ORDER(none)'

  const other = event.order.orderNo === CREATED.orderNo
    ? ''
    : ',other'

  return `ORDER(${event.order.status}/${event.order.chargeStatus}${other})`
}

function describePath(path: RenewalEvent[]): string {
  return path.length
    ? path.map(eventLabel).join(' -> ')
    : '<start>'
}

function pathTo(exploration: Exploration, state: RenewalState): string {
  return describePath(exploration.nodes.get(stateKey(state))?.path ?? [])
}

function pollableStates(exploration: Exploration): ExplorerNode[] {
  return [
    ...exploration.nodes.values(),
  ].filter(node =>
    node.state.kind === 'awaiting' || node.state.kind === 'paid_processing',
  )
}

function sweepTick(start: RenewalState, reducer: Reducer): { state: RenewalState, ticks: number } {
  let state = start
  let ticks = 0

  while (state.kind !== 'timed_out' && ticks < RENEW_POLL_LIMIT * 2) {
    state = reducer(state, { type: 'TICK' })
    ticks += 1
  }

  return { state, ticks }
}

function uiMappingViolations(exploration: Exploration, reducer: Reducer): string[] {
  const kinds = new Set<string>()

  for (const node of exploration.nodes.values())
    kinds.add(node.state.kind)

  for (const node of pollableStates(exploration))
    kinds.add(sweepTick(node.state, reducer).state.kind)

  const violations: string[] = []

  for (const kind of kinds) {
    if (!UI_KINDS.includes(kind as RenewalState['kind']))
      violations.push(`reachable state kind without a UI mapping: ${kind}`)
  }

  for (const kind of UI_KINDS) {
    if (!kinds.has(kind))
      violations.push(`UI state kind never reached: ${kind}`)
  }

  return violations
}

function pollingViolations(exploration: Exploration): string[] {
  const violations: string[] = []

  for (const node of exploration.nodes.values()) {
    const expected = node.state.kind === 'awaiting' || node.state.kind === 'paid_processing'

    if (isPolling(node.state) !== expected)
      violations.push(`${node.state.kind} polls=${isPolling(node.state)} via ${describePath(node.path)}`)
  }

  return violations
}

function paidDoneViolations(exploration: Exploration): string[] {
  const violations: string[] = []

  for (const edge of exploration.edges) {
    if (stateKey(edge.from) === stateKey(edge.to))
      continue

    if (edge.to.kind !== 'paid_done')
      continue

    const event = edge.event

    if (edge.from.kind !== 'awaiting' && edge.from.kind !== 'paid_processing') {
      violations.push(`paid_done from ${edge.from.kind} via ${pathTo(exploration, edge.from)} + ${eventLabel(event)}`)
      continue
    }

    if (event.type !== 'ORDER' || !event.order) {
      violations.push(`paid_done without an order row via ${pathTo(exploration, edge.from)} + ${eventLabel(event)}`)
      continue
    }

    const row = event.order

    if (row.orderNo !== edge.from.order.orderNo)
      violations.push(`paid_done from a non-matching order via ${pathTo(exploration, edge.from)}`)

    if (row.status !== 1 || row.chargeStatus !== 1)
      violations.push(`paid_done from ORDER(${row.status}/${row.chargeStatus}) via ${pathTo(exploration, edge.from)}`)
  }

  return violations
}

function closedViolations(exploration: Exploration): string[] {
  const violations: string[] = []

  for (const edge of exploration.edges) {
    if (stateKey(edge.from) === stateKey(edge.to))
      continue

    if (edge.to.kind !== 'closed')
      continue

    const event = edge.event

    if (event.type !== 'ORDER' || !event.order) {
      violations.push(`closed without an order row via ${pathTo(exploration, edge.from)} + ${eventLabel(event)}`)
      continue
    }

    const row = event.order

    if (!TERMINAL_STATUSES.includes(row.status as TerminalPaymentStatus))
      violations.push(`closed from ORDER(${row.status}/${row.chargeStatus}) via ${pathTo(exploration, edge.from)}`)

    if (row.chargeStatus !== 0)
      violations.push(`closed with charge status ${row.chargeStatus} via ${pathTo(exploration, edge.from)}`)

    if (edge.to.status !== row.status)
      violations.push(`closed carries status ${edge.to.status} for ORDER(${row.status}/${row.chargeStatus})`)
  }

  return violations
}

function tickViolations(exploration: Exploration, reducer: Reducer): string[] {
  const violations: string[] = []

  for (const node of pollableStates(exploration)) {
    if (node.state.kind !== 'awaiting' && node.state.kind !== 'paid_processing')
      continue

    const expectedTicks = RENEW_POLL_LIMIT - node.state.ticks
    const swept = sweepTick(node.state, reducer)

    if (swept.state.kind !== 'timed_out') {
      violations.push(`TICK never timed out from ${describePath(node.path)}`)
      continue
    }

    if (swept.ticks !== expectedTicks)
      violations.push(`TICK timed out after ${swept.ticks} of ${expectedTicks} ticks from ${describePath(node.path)}`)
  }

  for (const node of exploration.nodes.values()) {
    if (node.state.kind === 'awaiting' || node.state.kind === 'paid_processing')
      continue

    const next = reducer(node.state, { type: 'TICK' })

    if (stateKey(next) !== stateKey(node.state))
      violations.push(`TICK changed ${node.state.kind} via ${describePath(node.path)}`)
  }

  return violations
}

function closeViolations(exploration: Exploration, reducer: Reducer): string[] {
  const violations: string[] = []

  for (const node of exploration.nodes.values()) {
    const next = reducer(node.state, { type: 'CLOSE' })

    if (next.kind !== 'idle' || isPolling(next))
      violations.push(`CLOSE from ${node.state.kind} gave ${next.kind} via ${describePath(node.path)}`)
  }

  return violations
}

function expectedResolution(
  kind: 'awaiting' | 'paid_processing',
  status: number,
  chargeStatus: number,
): RenewalState['kind'] | 'unchanged' {
  if (status === 1 && chargeStatus === 1)
    return 'paid_done'
  if (status === 1 && chargeStatus === 0)
    return 'paid_processing'
  if (TERMINAL_STATUSES.includes(status as TerminalPaymentStatus) && chargeStatus === 0)
    return 'closed'
  if (status === 0 && chargeStatus === 0 && kind === 'awaiting')
    return 'unchanged'
  return 'failed'
}

function orderMatrixViolations(exploration: Exploration, reducer: Reducer): string[] {
  const violations: string[] = []

  for (const node of pollableStates(exploration)) {
    if (node.state.kind !== 'awaiting' && node.state.kind !== 'paid_processing')
      continue

    const cases = [
      ...ORDER_MATRIX,
      ...UNKNOWN_CASES,
    ]

    for (const item of cases) {
      const label = `ORDER(${item.status}/${item.chargeStatus}) on ${node.state.kind}`

      let next: RenewalState

      try {
        next = reducer(node.state, {
          type: 'ORDER',
          order: orderRow(item.status, item.chargeStatus, node.state.order.orderNo),
        })
      }
      catch (error) {
        violations.push(`${label} threw ${String(error)} via ${describePath(node.path)}`)
        continue
      }

      const expected = expectedResolution(node.state.kind, item.status, item.chargeStatus)

      if (expected === 'unchanged') {
        if (stateKey(next) !== stateKey(node.state))
          violations.push(`${label} changed the state to ${next.kind} via ${describePath(node.path)}`)
        continue
      }

      if (next.kind !== expected) {
        violations.push(`${label} resolved to ${next.kind}, expected ${expected} via ${describePath(node.path)}`)
        continue
      }

      if (next.kind === 'failed' && next.stage !== 'order')
        violations.push(`${label} failed at stage ${next.stage} via ${describePath(node.path)}`)
    }

    const other = reducer(node.state, {
      type: 'ORDER',
      order: orderRow(1, 1, 'OTHER-ORDER'),
    })

    if (stateKey(other) !== stateKey(node.state))
      violations.push(`non-matching order changed ${node.state.kind} via ${describePath(node.path)}`)

    const absent = reducer(node.state, { type: 'ORDER' })

    if (stateKey(absent) !== stateKey(node.state))
      violations.push(`absent order changed ${node.state.kind} via ${describePath(node.path)}`)
  }

  return violations
}

function paidFailedViolations(exploration: Exploration): string[] {
  const violations: string[] = []

  if (PAID_KINDS.includes('failed'))
    violations.push('failed is classified as a paid state')

  for (const node of exploration.nodes.values()) {
    const paid = PAID_KINDS.includes(node.state.kind)
    const failed = node.state.kind === 'failed'

    if (paid && failed)
      violations.push(`${node.state.kind} is both paid and failed via ${describePath(node.path)}`)

    if (failed && 'native' in node.state)
      violations.push(`failed state keeps the payment QR via ${describePath(node.path)}`)

    if (paid && 'stage' in node.state)
      violations.push(`paid state keeps a failure stage via ${describePath(node.path)}`)
  }

  return violations
}

function droppingStatusThree(state: RenewalState, event: RenewalEvent): RenewalState {
  if (event.type === 'ORDER' && event.order?.status === 3)
    return state
  return renew(state, event)
}

function keepingAwaitingOnClose(state: RenewalState, event: RenewalEvent): RenewalState {
  if (event.type === 'CLOSE' && state.kind === 'awaiting')
    return state
  return renew(state, event)
}

describe('renewal state machine', () => {
  const exploration = explore(renew)

  it('has a UI mapping for every reachable state kind', () => {
    expect(uiMappingViolations(exploration, renew)).toEqual([])
  })

  it('polls only in awaiting and paid_processing', () => {
    expect(pollingViolations(exploration)).toEqual([])
  })

  it('reaches paid_done only through a matching paid and charged order', () => {
    expect(paidDoneViolations(exploration)).toEqual([])
  })

  it('closes only through a terminal payment status', () => {
    expect(closedViolations(exploration)).toEqual([])
  })

  it('times out after exactly the poll limit', () => {
    expect(tickViolations(exploration, renew)).toEqual([])
  })

  it('returns to idle on CLOSE from every reachable state', () => {
    expect(closeViolations(exploration, renew)).toEqual([])
  })

  it('defines every status and charge status combination', () => {
    expect(orderMatrixViolations(exploration, renew)).toEqual([])
  })

  it('never marks a state as both paid and failed', () => {
    expect(paidFailedViolations(exploration)).toEqual([])
  })

  it('catches a checked defect that drops the status 3 transition', () => {
    const mutant = explore(droppingStatusThree)

    expect(orderMatrixViolations(mutant, droppingStatusThree).length).toBeGreaterThan(0)
  })

  it('catches a checked defect whose CLOSE keeps awaiting', () => {
    const mutant = explore(keepingAwaitingOnClose)

    expect(closeViolations(mutant, keepingAwaitingOnClose).length).toBeGreaterThan(0)
  })
})
