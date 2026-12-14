import {
  WL_ExtEventID,
  WL_IDbMsgDataType,
  WL_IDbMsgDataStatus,
  WL_IDbSessionType,
  type WL_ExtEventCallback,
  type WL_ExtEventPayload,
  type WL_IDbMsgData,
  type WL_IDbSession,
  type WL_IDbUserInfo,
  type WL_LoginOptions,
  type WL_MessagesFilter,
  type WL_SubscribeMap,
  type WL_SubscribeTopic,
} from '@vois/weila-sdk-node'
import type { TuiCorePort, TuiHost } from '../src/app-host'

const FAKE_USER: WL_IDbUserInfo = {
  userId: 41001,
  weilaNum: '41001',
  sex: 1,
  nick: '测试账号',
  pinyinName: '',
  avatar: '',
  status: 1,
  userType: 0,
  created: 1700000000,
}

interface SessionSpec {
  sessionId: string
  sessionType: number
  sessionName: string
}

export interface FakeHostSpec {
  user?: WL_IDbUserInfo
  sessions?: SessionSpec[]
  historyBySession?: Record<string, WL_IDbMsgData[]>
}

export interface FakeHostHarness {
  host: TuiHost
  user: WL_IDbUserInfo
  sessions: WL_IDbSession[]
  loginCalls: Array<{
    account: string
    password: string
    countryCode: string
    options: WL_LoginOptions | undefined
  }>
  authInfoCalls: Array<{ appId: string; appKey: string }>
  webSockCalls: string[]
  sendCalls: Array<{ sessionId: string; sessionType: number; text: string }>
  subscriptions: Array<{
    topic: WL_SubscribeTopic
    filter?: WL_MessagesFilter
    immediately?: boolean
  }>
  failNextLogin(error: Error): void
  setSendResult(result: boolean): void
  emitMessage(msg: WL_IDbMsgData): void
  emitEvent(eventId: WL_ExtEventID, payload: WL_ExtEventPayload): void
  seedHistory(msg: WL_IDbMsgData): void
  emitSessionUpdate(): void
  flush(): Promise<void>
}

function textMessage(
  sessionId: string,
  sessionType: number,
  msgId: number,
  text: string,
): WL_IDbMsgData {
  return {
    combo_id: `${sessionId}_${sessionType}_${msgId}`,
    senderId: 41001 + msgId,
    sessionId,
    sessionType,
    msgId,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
    created: 1765000000 + msgId * 60,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    textData: text,
  }
}

export function textOf(msg: WL_IDbMsgData | undefined): string | undefined {
  return msg !== undefined && 'textData' in msg ? msg.textData : undefined
}

export function createFakeHostHarness(spec: FakeHostSpec = {}): FakeHostHarness {
  const user = spec.user ?? FAKE_USER
  const sessionSpecs: SessionSpec[] = spec.sessions ?? [
    {
      sessionId: '2001',
      sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      sessionName: '王工',
    },
    {
      sessionId: '2002',
      sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      sessionName: '李工',
    },
  ]

  const historyBySession = new Map<string, WL_IDbMsgData[]>(
    sessionSpecs.map((definition) => [
      definition.sessionId,
      spec.historyBySession?.[definition.sessionId] ?? [
        textMessage(
          definition.sessionId,
          definition.sessionType,
          1,
          `${definition.sessionName} 的第一条`,
        ),
        textMessage(
          definition.sessionId,
          definition.sessionType,
          2,
          `${definition.sessionName} 的第二条`,
        ),
      ],
    ]),
  )

  const sessions: WL_IDbSession[] = sessionSpecs.map((definition, index) => {
    const lastMsgData = historyBySession.get(definition.sessionId)?.at(-1)

    return {
      combo_id_type: `${definition.sessionId}_${definition.sessionType}`,
      sessionId: definition.sessionId,
      sessionType: definition.sessionType,
      sessionName: definition.sessionName,
      sessionAvatar: '',
      readMsgId: lastMsgData?.msgId ?? 0,
      lastMsgId: lastMsgData?.msgId ?? 0,
      unreadCount: index,
      latestUpdate: 1765000000 + index,
      status: 0,
      lastMsgData,
    }
  })

  const loginCalls: FakeHostHarness['loginCalls'] = []
  const authInfoCalls: FakeHostHarness['authInfoCalls'] = []
  const webSockCalls: FakeHostHarness['webSockCalls'] = []
  const sendCalls: FakeHostHarness['sendCalls'] = []
  const subscriptions: FakeHostHarness['subscriptions'] = []
  const sessionSubscribers: WL_SubscribeMap['sessionList']['callback'][] = []
  const eventListeners: WL_ExtEventCallback[] = []
  const messageSubscribers: Array<{
    filter: WL_MessagesFilter
    callback: WL_SubscribeMap['messages']['callback']
  }> = []
  let pendingLoginError: Error | undefined
  let sendResult = true

  const core: TuiCorePort = {
    getLoginUserInfo: () => user,

    weila_login: async (account, password, countryCode, options) => {
      loginCalls.push({ account, password, countryCode, options })

      if (pendingLoginError) {
        const error = pendingLoginError

        pendingLoginError = undefined
        throw error
      }

      return user
    },

    weila_setAuthInfo: (appId, appKey) => {
      authInfoCalls.push({ appId, appKey })
    },

    weila_setWebSock: (webSock) => {
      webSockCalls.push(webSock)
    },

    weila_getSessionsFromDb: async () => sessions,

    weila_getUserInfos: async () => [],

    weila_setProfileResolver: () => {},

    weila_getMsgDatas: async (sessionId, sessionType, fromMsgId, count) => {
      return (historyBySession.get(sessionId) ?? [])
        .filter((msg) => msg.sessionType === sessionType && msg.msgId > fromMsgId)
        .slice(0, count)
    },

    weila_sendTextMsg: async (sessionId, sessionType, text) => {
      sendCalls.push({ sessionId, sessionType, text })

      return sendResult
    },

    weila_subscribe: (topic, callback, options) => {
      subscriptions.push({ topic, filter: options?.filter, immediately: options?.immediately })

      if (topic === 'sessionList') {
        const handler = callback as WL_SubscribeMap['sessionList']['callback']

        sessionSubscribers.push(handler)

        if (options?.immediately) handler(sessions)

        return () => {
          const index = sessionSubscribers.indexOf(handler)

          if (index !== -1) sessionSubscribers.splice(index, 1)
        }
      }

      const handler = callback as WL_SubscribeMap['messages']['callback']

      messageSubscribers.push({
        filter: options?.filter ?? { sessionId: '', sessionType: -1 },
        callback: handler,
      })

      return () => {
        const index = messageSubscribers.findIndex((subscriber) => subscriber.callback === handler)

        if (index !== -1) messageSubscribers.splice(index, 1)
      }
    },

    weila_onEvent: (callback) => {
      eventListeners.push(callback)
    },

    weila_logout: async () => {
      return true
    },
  }

  return {
    host: { core, events: [] },
    user,
    sessions,
    loginCalls,
    authInfoCalls,
    webSockCalls,
    sendCalls,
    subscriptions,
    failNextLogin(error: Error): void {
      pendingLoginError = error
    },
    setSendResult(result: boolean): void {
      sendResult = result
    },
    emitMessage(msg: WL_IDbMsgData): void {
      historyBySession.set(msg.sessionId, [...(historyBySession.get(msg.sessionId) ?? []), msg])

      for (const subscriber of messageSubscribers) {
        if (
          subscriber.filter.sessionId === msg.sessionId &&
          subscriber.filter.sessionType === msg.sessionType
        ) {
          subscriber.callback(msg)
        }
      }
    },
    emitEvent(eventId: WL_ExtEventID, payload: WL_ExtEventPayload): void {
      for (const listener of eventListeners) listener(eventId, payload)
    },
    seedHistory(msg: WL_IDbMsgData): void {
      historyBySession.set(msg.sessionId, [...(historyBySession.get(msg.sessionId) ?? []), msg])
    },
    emitSessionUpdate(): void {
      for (const subscriber of sessionSubscribers) subscriber(sessions)
    },
    flush(): Promise<void> {
      return new Promise((resolve) => {
        setTimeout(resolve, 0)
      })
    },
  }
}

export { textMessage }
