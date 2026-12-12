import { fromPromise } from 'xstate'
import type { AnyEventObject } from 'xstate'
import { fsmEvents, mainFsm, systemWatchdogActor } from '../fsm/machines'
import type { MainFsmContext, MainFsmUserEvent } from '../fsm/machines'
import { createLogger } from '../log/logger'
import { WL_LoginParam, WL_LoginResult, WL_NetworkEventID } from './internal-data'
import type { WL_NetworkEventPayload } from './internal-data'
import type { WL_PromiseCallback } from './internal-data'
import {
  WL_DataPrepareInd,
  WL_DataPrepareState,
  WL_ExtEventID,
  WL_ExtEventPayload,
} from './external-data'
import { isServiceSessionType } from '../database/db-data'
import { WeilaDB } from '../database/db'
import { isString } from './type-guards'
import { toError } from './utils'
import type { WL_IDbSession, WL_IDbUserInfo } from '../database/db-data'

const log = createLogger('CORE')

interface WeilaMainFsmLoginModule {
  loginReq: (
    account: string,
    password: string,
    countryCode: string,
    md5: boolean,
  ) => Promise<WL_IDbUserInfo>
  logoutReq: () => Promise<boolean>
  sendHeartbeat: () => Promise<boolean>
  refreshToken: () => Promise<boolean>
  initExtension: () => Promise<boolean>
}

export interface MainFsmDeps {
  loadResource: () => Promise<boolean>
  sendNetworkEvent: (event: WL_NetworkEventID, data: WL_NetworkEventPayload) => void
  sendExtEvent: (event: WL_ExtEventID, data: WL_ExtEventPayload) => void
  sendToFsm: (event: MainFsmUserEvent) => void
  setLoginUserInfo: (userInfo: WL_IDbUserInfo) => void
  setLoginReady: (ready: boolean) => void
  requestLogout: () => Promise<boolean>
  checkWaitingTimeouts: () => void
  rejectAll: (reason: string) => void
  readonly maxRetryLoginTimes: number
  readonly loginModule: WeilaMainFsmLoginModule
  readonly friendModule: { initFriends: () => Promise<boolean> }
  readonly groupModule: { initGroups: () => Promise<boolean> }
  readonly businessModule: { initService: (dbSessionList: WL_IDbSession[]) => Promise<boolean> }
  readonly sessionModule: {
    initSessions: () => Promise<boolean>
    getSessionList: () => WL_IDbSession[]
  }
}

function isLoadResourceEvent(
  event: AnyEventObject,
): event is AnyEventObject & { data: WL_PromiseCallback } {
  return event.type === fsmEvents.FSM_LOAD_RESOURCE_EVT && 'data' in event
}

interface ErrorLike {
  message?: unknown
  error?: unknown
  callback?: unknown
}

function isErrorLike(value: unknown): value is ErrorLike {
  return typeof value === 'object' && value !== null
}

function isLoginResult(value: unknown): value is WL_LoginResult {
  if (!isErrorLike(value)) return false

  const callback = value.callback

  return (
    typeof callback === 'object' &&
    callback !== null &&
    'resolve' in callback &&
    'reject' in callback
  )
}

function errorMessage(cause: unknown): string {
  if (cause instanceof Error) return cause.message

  if (isErrorLike(cause)) {
    if (isString(cause.message)) return cause.message

    if (cause.error instanceof Error) return cause.error.message

    if (isErrorLike(cause.error) && isString(cause.error.message)) {
      return cause.error.message
    }
  }

  return ''
}

function onResourceLoadFail(event: { error?: unknown }): void {
  log.error('初始加载数据出错', event.error)
}

function onLoadingResource(): void {
  log.info('加载数据成功')
}

function isDefinitiveRejection(event: AnyEventObject): boolean {
  if (event.type !== fsmEvents.FSM_LOGIN_PROCEDURE_FAIL_EVT || !('data' in event)) return false

  const message = errorMessage(event.data)

  return message.search(/.*-MESSAGE:.*:END/) !== -1
}

function onConnecting(context: MainFsmContext, event: AnyEventObject): void {
  log.info('onConnecting:', context, event)
}

function onDisconnectInReadyState(): void {}

function onLoginRetryFail(context: MainFsmContext, event: AnyEventObject): void {
  log.info('onLoginRetryFail', event)

  const loginParam: WL_LoginParam | null = context.loginParam

  if (!loginParam) {
    context.loginParam = null

    return
  }

  const reason: unknown = 'data' in event ? event.data : undefined
  const error = isErrorLike(reason) ? reason.error : undefined

  if (error !== undefined && error !== null) {
    loginParam.callback.reject(toError(error))
  } else {
    loginParam.callback.reject(new Error('登陆尝试多次失败'))
  }

  context.loginParam = null
}

export function createMainFsmMachine(deps: MainFsmDeps): typeof mainFsm {
  let heartbeatTimerId: ReturnType<typeof setInterval> | null = null
  let refreshTokenTimerId: ReturnType<typeof setInterval> | null = null

  async function loadResource(_context: MainFsmContext, event: AnyEventObject): Promise<boolean> {
    if (!isLoadResourceEvent(event)) {
      return Promise.reject(new Error('loadResource invoked without a promise callback'))
    }

    const callback = event.data

    try {
      await deps.loadResource()
      callback.resolve(true)
      log.info('加载数据成功')
    } catch (e) {
      log.error('加载数据失败', e)
      callback.reject(toError(e))

      return Promise.reject(e)
    }

    return true
  }

  async function prepareData(): Promise<boolean> {
    const ind: WL_DataPrepareInd = {
      state: WL_DataPrepareState.PREPARE_PROGRESS_IND,
      msg: 'SDK.FriendInit',
    }

    deps.sendExtEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, ind)
    await deps.friendModule.initFriends()
    ind.msg = 'SDK.GroupInit'
    deps.sendExtEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, ind)
    await deps.groupModule.initGroups()
    ind.msg = 'SDK.SessionInit'
    deps.sendExtEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, ind)
    await deps.sessionModule.initSessions()
    ind.msg = 'SDK.ExtensionInit'
    deps.sendExtEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, ind)
    await deps.loginModule.initExtension()

    ind.msg = 'SDK.Services'
    deps.sendExtEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, ind)
    const sessionList = deps.sessionModule.getSessionList()

    try {
      await deps.businessModule.initService(
        sessionList.filter((value) => {
          return isServiceSessionType(value.sessionType)
        }),
      )
    } catch (e) {
      log.error('初始化服务失败:', e)
    }

    return true
  }

  async function logout(): Promise<boolean> {
    try {
      return await deps.loginModule.logoutReq()
    } finally {
      deps.rejectAll('logout')
      WeilaDB.close()
    }
  }

  function onCoreInited(): void {
    deps.rejectAll('core inited')
  }

  async function loginServer(context: MainFsmContext): Promise<WL_LoginResult> {
    const loginParam: WL_LoginParam | null = context.loginParam

    if (!loginParam) {
      return Promise.reject(new Error('loginServer invoked without a login parameter'))
    }

    const loginResult: WL_LoginResult = { callback: loginParam.callback }

    loginParam.retryCount++

    try {
      log.info('开始登陆')
      loginResult.loginUserInfo = await deps.loginModule.loginReq(
        loginParam.account,
        loginParam.password,
        loginParam.countryCode,
        loginParam.md5,
      )
      log.info('loginServer succ', loginResult)

      return loginResult
    } catch (e) {
      loginResult.error = e
      log.info('loginServer error', loginResult, e)

      return Promise.reject(loginResult)
    }
  }

  function onException(event: { error?: unknown }): void {
    deps.sendExtEvent(WL_ExtEventID.WL_EXT_SYSTEM_EXCEPTION_IND, toError(event.error))
  }

  function onDataInit(): void {
    const ind: WL_DataPrepareInd = {
      state: WL_DataPrepareState.START_PREPARING,
      msg: 'Commons.startPrepare',
    }

    deps.sendExtEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, ind)
  }

  function onDataInited(): void {
    const ind: WL_DataPrepareInd = {
      state: WL_DataPrepareState.PREPARE_SUCC_END,
      msg: 'Commons.prepareFinishSucc',
    }

    deps.sendExtEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, ind)
  }

  function onDataPrepareFail(): void {
    void deps.requestLogout().then((_value) => {})

    const ind: WL_DataPrepareInd = {
      state: WL_DataPrepareState.PREPARE_FAIL_END,
      msg: 'Commons.prepareFinishFail',
    }

    deps.sendExtEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, ind)
  }

  function onLoginFail(event: { error?: unknown }): void {
    log.info('onLoginFail:', event)
    deps.sendNetworkEvent(WL_NetworkEventID.NET_DISCONNECT_EVT, null)
    deps.sendToFsm({
      type: fsmEvents.FSM_LOGIN_PROCEDURE_FAIL_EVT,
      data: event.error,
    })
  }

  function onLoginSucc(loginResult: WL_LoginResult): void {
    log.info('onLogin:', loginResult)

    if (loginResult.loginUserInfo) {
      deps.setLoginUserInfo(loginResult.loginUserInfo)
    }

    if (loginResult.callback) {
      loginResult.callback.resolve(loginResult.loginUserInfo)
    }

    deps.sendToFsm({
      type: fsmEvents.FSM_LOGIN_PROCEDURE_SUCC_EVT,
      data: loginResult,
    })
  }

  function onSysTimeChecking(): void {
    deps.checkWaitingTimeouts()
  }

  function onReadyEntry(): void {
    log.info('系统已经准备好，可以接受任何消息')
    deps.setLoginReady(true)
    heartbeatTimerId = setInterval(() => {
      deps.loginModule
        .sendHeartbeat()
        .then((_value) => {
          log.info('发送心跳成功')
        })
        .catch((reason) => {
          log.error('发送心跳失败', reason)
        })
    }, 59000)

    refreshTokenTimerId = setInterval(() => {
      deps.loginModule
        .refreshToken()
        .then((_value) => {
          log.info('刷新token成功')
        })
        .catch((reason) => {
          log.error('刷新token失败:', reason)
        })
    }, 3600000)
  }

  function onReadyExit(): void {
    log.info('系统没有准备好')
    deps.setLoginReady(false)

    if (heartbeatTimerId !== null) clearInterval(heartbeatTimerId)
    heartbeatTimerId = null

    if (refreshTokenTimerId !== null) clearInterval(refreshTokenTimerId)
    refreshTokenTimerId = null
  }

  function canRetry(context: MainFsmContext): boolean {
    const loginParam = context.loginParam

    if (!loginParam) return false

    log.info('canRetry', loginParam)

    return loginParam.retryCount < deps.maxRetryLoginTimes
  }

  function connectServer(): void {
    deps.sendNetworkEvent(WL_NetworkEventID.NET_CONNECT_EVT, null)
  }

  return mainFsm.provide({
    actors: {
      loadResource: fromPromise(({ input }) => loadResource(input.context, input.event)),
      prepareData: fromPromise(() => prepareData()),
      loginServer: fromPromise(({ input }) => loginServer(input.context)),
      logout: fromPromise(() => logout()),
      systemWatchdog: systemWatchdogActor,
    },
    actions: {
      onResourceLoadFail: ({ event }) => {
        if ('error' in event) onResourceLoadFail(event)
      },
      onLoadingResource,
      onException: ({ event }) => {
        if ('error' in event) onException(event)
      },
      onReadyEntry,
      onReadyExit,
      onSysTimeChecking,
      onDataInit,
      onDataInited,
      onDataPrepareFail,
      onCoreInited,
      onLoginServerSucc: ({ event }) => {
        if ('output' in event && isLoginResult(event.output)) onLoginSucc(event.output)
      },
      onLoginServerFail: ({ event }) => {
        if ('error' in event) onLoginFail(event)
      },
      connectServer,
      onConnecting: ({ context, event }) => onConnecting(context, event),
      onDisconnectInReadyState,
      onLoginRetryFail: ({ context, event }) => onLoginRetryFail(context, event),
    },
    guards: {
      canRetry: ({ context }) => canRetry(context),
      isDefinitiveRejection: ({ event }) => isDefinitiveRejection(event),
    },
  })
}
