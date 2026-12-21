type Phase =
  | 'inited'
  | 'connecting'
  | 'logining'
  | 'loginTry'
  | 'dataInit'
  | 'ready'
  | 'logoutProcedure'

type Outcome = 'ok' | 'serverReject' | 'netError'

const retrySuccessors: Record<0 | 1 | 2, 0 | 1 | 2> = { 0: 1, 1: 2, 2: 2 }
const callbackSuccessors: Record<0 | 1 | 2, 0 | 1 | 2> = { 0: 1, 1: 2, 2: 2 }
const sessionSuccessors: Record<1 | 2 | 3, 1 | 2 | 3> = { 1: 2, 2: 3, 3: 3 }

let phase: Phase = 'inited'
let loginParamLive = false
let retryCount: 0 | 1 | 2 = 0
let callbackInvocations: 0 | 1 | 2 = 0
let session: 1 | 2 | 3 = 1
let appCallbackDead = false

export const startLogin = () => {
  if (phase !== 'inited') return

  if (session >= 3) return

  phase = 'connecting'
  loginParamLive = true
  retryCount = 0
  callbackInvocations = 0
  appCallbackDead = false
  session = sessionSuccessors[session]
}

export const netConnected = () => {
  if (phase !== 'connecting') return

  phase = 'logining'
}

export const netDisconnected = () => {
  if (phase === 'connecting') {
    phase = 'loginTry'
  } else if (phase === 'dataInit' || phase === 'ready') {
    retryCount = 0
    phase = 'connecting'
  }
}

export const connectingInterrupts = () => {
  if (phase !== 'connecting') return

  phase = 'loginTry'
}

export const retryTimerExpires = () => {
  if (phase !== 'loginTry') return

  const canRetry = loginParamLive && retryCount < 2

  if (canRetry) {
    phase = 'connecting'
  } else {
    if (loginParamLive && !appCallbackDead) {
      callbackInvocations = callbackSuccessors[callbackInvocations]
    }

    loginParamLive = false
    appCallbackDead = false
    phase = 'inited'
  }
}

export const loginSettles = (outcome: Outcome) => {
  if (phase !== 'logining') return

  if (!loginParamLive) {
    phase = 'loginTry'

    return
  }

  retryCount = retrySuccessors[retryCount]

  if (outcome === 'ok') {
    if (!appCallbackDead) callbackInvocations = callbackSuccessors[callbackInvocations]
    appCallbackDead = true
    phase = 'dataInit'
  } else if (outcome === 'serverReject') {
    if (loginParamLive && !appCallbackDead) {
      callbackInvocations = callbackSuccessors[callbackInvocations]
    }

    loginParamLive = false
    appCallbackDead = false
    phase = 'inited'
  } else {
    phase = 'loginTry'
  }
}

export const dataInitSettles = () => {
  if (phase !== 'dataInit') return

  phase = 'ready'
}

export const logout = () => {
  if (phase === 'logoutProcedure') return

  phase = 'logoutProcedure'
}

export const logoutSettles = () => {
  if (phase !== 'logoutProcedure') return

  phase = 'inited'
}

export const callbackInvokedAtMostOnce = () => callbackInvocations <= 1

export const reconnectNeverRunsWithoutCredentials = () =>
  !(phase === 'connecting' && !loginParamLive)

export const silentReloginNeverStuckWithBudget = () =>
  !(phase === 'connecting' && loginParamLive && appCallbackDead && retryCount >= 2)
