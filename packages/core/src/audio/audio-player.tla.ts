type PlayerState =
  | 'closed'
  | 'opening'
  | 'stopped'
  | 'starting'
  | 'started'
  | 'pausing'
  | 'paused'
  | 'resuming'
  | 'stopping'
  | 'closing'

type Kind = 'open' | 'start' | 'pause' | 'resume' | 'stop' | 'close'

type Round = 1 | 2 | 3 | 4 | 5

const timeoutState: Record<Kind, PlayerState> = {
  open: 'closed',
  start: 'stopped',
  pause: 'started',
  resume: 'paused',
  stop: 'stopped',
  close: 'closed',
}

const rspState: Record<Kind, PlayerState> = {
  open: 'stopped',
  start: 'started',
  pause: 'paused',
  resume: 'started',
  stop: 'stopped',
  close: 'closed',
}

const countSuccessors: Record<0 | 1 | 2 | 3 | 4 | 5, 0 | 1 | 2 | 3 | 4 | 5> = {
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 5,
}

const epochSuccessors: Record<0 | 1 | 2 | 3 | 4 | 5 | 6, 0 | 1 | 2 | 3 | 4 | 5 | 6> = {
  0: 1,
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 6,
  6: 6,
}

const roundOf: Record<0 | 1 | 2 | 3 | 4 | 5, Round> = {
  0: 1,
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
} satisfies Record<number, Round>

let playerState: PlayerState = 'closed'

let requests: {
  kind: Kind
  round: Round
  armed: boolean
  settledBy: 'none' | 'rsp' | 'timeout'
  epochAtIssue: number
  snapshot: PlayerState
}[] = []

let responses: { round: Round; consumed: boolean }[] = []
let roundsIssued: 0 | 1 | 2 | 3 | 4 | 5 = 0
let settleEpoch: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0
let restores: { round: Round; faithful: boolean }[] = []
let settlements: Round[] = []

function issue(kind: Kind): void {
  if (roundsIssued >= 5) return

  roundsIssued = countSuccessors[roundsIssued]
  const round = roundOf[roundsIssued]
  requests.push({
    kind,
    round,
    armed: true,
    settledBy: 'none',
    epochAtIssue: settleEpoch,
    snapshot: playerState,
  })

  responses.push({ round, consumed: false })
}

export const openPlayer = () => {
  if (roundsIssued >= 5) return

  if (playerState !== 'closed') return

  issue('open')
  playerState = 'opening'
}

export const startPlay = () => {
  if (roundsIssued >= 5) return

  if (playerState !== 'stopped') return

  issue('start')
  playerState = 'starting'
}

export const pausePlay = () => {
  if (roundsIssued >= 5) return

  if (playerState !== 'started') return

  issue('pause')
  playerState = 'pausing'
}

export const resumePlay = () => {
  if (roundsIssued >= 5) return

  if (playerState !== 'paused') return

  issue('resume')
  playerState = 'resuming'
}

export const stopPlay = () => {
  if (roundsIssued >= 5) return

  if (
    playerState !== 'starting' &&
    playerState !== 'started' &&
    playerState !== 'pausing' &&
    playerState !== 'paused' &&
    playerState !== 'resuming'
  )
    return

  issue('stop')
  playerState = 'stopping'
}

export const closePlayer = () => {
  if (roundsIssued >= 5) return

  if (playerState === 'closed' || playerState === 'closing') return

  issue('close')
  playerState = 'closing'
}

export const responseArrives = (round: Round) => {
  const response = responses.find((r) => r.round === round && !r.consumed)
  const request = requests.find((r) => r.round === round)

  if (!response || !request) return

  if (!request.armed) return

  response.consumed = true
  request.armed = false
  request.settledBy = 'rsp'
  settlements.push(round)
  playerState = rspState[request.kind]
  settleEpoch = epochSuccessors[settleEpoch]
}

export const requestTimesOut = (round: Round) => {
  const request = requests.find((r) => r.round === round && r.armed)

  if (!request) return

  request.armed = false
  request.settledBy = 'timeout'
  settlements.push(round)

  const superseded = settleEpoch !== request.epochAtIssue

  if (!superseded) {
    playerState = timeoutState[request.kind]
    settleEpoch = epochSuccessors[settleEpoch]
  }

  if (
    !superseded &&
    (request.kind === 'start' || request.kind === 'pause' || request.kind === 'resume')
  ) {
    restores.push({ round, faithful: playerState === request.snapshot })
  }
}

export const atMostOneSettlementPerRequest = () =>
  settlements.every((round) => settlements.filter((x) => x === round).length === 1)

export const timeoutRestoresTheSettledState = () => restores.every((r) => r.faithful)

export const staleResumeTimeoutNeverYieldsPaused = () =>
  !(
    playerState === 'paused' &&
    requests.some(
      (r, i) =>
        r.kind === 'resume' &&
        r.settledBy === 'timeout' &&
        requests.slice(i + 1).some((n) => n.settledBy === 'rsp'),
    )
  )
