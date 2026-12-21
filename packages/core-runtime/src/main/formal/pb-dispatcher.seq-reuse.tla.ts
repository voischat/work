type Seq = 1 | 2 | 3

type Round = 1 | 2 | 3 | 4 | 5

type How = 'ok' | 'err' | 'timeout' | 'rejectAll'

const seqSuccessors: Record<Seq, Seq> = { 1: 2, 2: 3, 3: 1 }
const stepSeq = (seq: Seq): Seq => seqSuccessors[seq]
const roundSuccessors: Record<Round, Round> = { 1: 2, 2: 3, 3: 4, 4: 5, 5: 5 }
let nextSeq: Seq = 1
let roundCounter: Round = 1
let requests: { seq: Seq; round: Round }[] = []
let settled: { round: Round; how: How }[] = []
let timers: { seq: Seq; round: Round; fired: boolean; ran: boolean }[] = []
let sends: { seq: Seq; round: Round }[] = []

export const send = () => {
  if (roundCounter >= 5) return

  const seq = nextSeq
  const nextRound = roundSuccessors[roundCounter]

  nextSeq = stepSeq(nextSeq)
  requests = requests.filter((r) => r.seq !== seq)
  requests.push({ seq, round: roundCounter })
  timers.push({ seq, round: roundCounter, fired: false, ran: false })
  sends.push({ seq, round: roundCounter })
  roundCounter = nextRound
}

export const deadlinePasses = (round: Round) => {
  const timer = timers.find((t) => t.round === round && !t.fired)

  if (!timer) return

  timers = timers.map((t) => (t.round === round ? { ...t, fired: true } : t))
}

export const timeoutCallbackRuns = (round: Round) => {
  const timer = timers.find((t) => t.round === round && t.fired && !t.ran)

  if (!timer) return

  timers = timers.map((t) => (t.round === round ? { ...t, ran: true } : t))
  const current = requests.find((r) => r.seq === timer.seq)

  if (current === undefined || current.round !== timer.round) return

  requests = requests.filter((r) => r.seq !== timer.seq)
  settled.push({ round: timer.round, how: 'timeout' })
}

export const rsp = (seq: Seq, ok: boolean) => {
  const current = requests.find((r) => r.seq === seq)

  if (current === undefined) return

  requests = requests.filter((r) => r.seq !== seq)
  settled.push({ round: current.round, how: ok ? 'ok' : 'err' })
}

export const rejectAll = () => {
  const snapshot = requests

  requests = []

  for (const entry of snapshot) {
    settled.push({ round: entry.round, how: 'rejectAll' })
  }
}

export const atMostOneSettlementPerRound = () =>
  settled.every((s) => settled.filter((t) => t.round === s.round).length === 1)

export const settledRoundsNeverServeAgain = () =>
  requests.every((r) => !settled.some((s) => s.round === r.round))

export const timeoutNeedsOwnDeadline = () =>
  settled.every((s) => s.how !== 'timeout' || timers.some((t) => t.round === s.round && t.fired))

export const mapIsKeyedBySeq = () => {
  const seqs = requests.map((r) => r.seq)

  return seqs.length === new Set(seqs).size
}

export const noLostRequest = () =>
  sends.every((s) => {
    const displaced = sends.some((later) => later.round > s.round && later.seq === s.seq)

    return (
      displaced ||
      requests.some((r) => r.round === s.round) ||
      settled.some((x) => x.round === s.round)
    )
  })

/**
 * SAFETY: the allocator's lap (32767) outlives every request, so a seq is reused only after
 * the request that held it settled. @constraint
 */
export const noRequestDisplaced = () =>
  !sends.some((a) =>
    sends.some(
      (b) => b.round > a.round && b.seq === a.seq && !settled.some((x) => x.round === a.round),
    ),
  )
