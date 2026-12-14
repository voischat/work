import { createSignal, type Accessor } from 'solid-js'
import type { SavedAccount, SavedAccountKey, SavedLoginInput } from './auth-store'
import {
  WL_DataPrepareState,
  WL_ExtEventID,
  type WL_ExtEventCallback,
  type WL_IDbMsgData,
  type WL_IDbSession,
  type WL_IDbUserInfo,
  type WL_LoginOptions,
  type WL_ProfileResolver,
  type WL_SubscribeMap,
  type WL_SubscribeTopic,
  type WlEventRecord,
} from '@vois/weila-sdk-node'

type AuthStatus = 'idle' | 'initializing' | 'ready' | 'logging-in' | 'logged-in' | 'error'

interface AuthState {
  status: AuthStatus
  user?: WL_IDbUserInfo
  error?: string
}

interface LoginCredentials {
  appId: string
  appKey: string
  account: string
  password: string
  webSock?: string
}

export interface AppOptions {
  defaults?: Partial<LoginCredentials>
  countryCode?: string
  md5?: boolean
  savedAccounts?: SavedAccount[]
  onLoginSuccess?: (entry: SavedLoginInput) => void
  onRemoveSavedAccount?: (key: SavedAccountKey) => void
}

export interface TuiCorePort {
  getLoginUserInfo(): WL_IDbUserInfo
  weila_login(
    account: string,
    password: string,
    countryCode: string,
    options?: WL_LoginOptions,
  ): Promise<WL_IDbUserInfo>
  weila_setAuthInfo(appId: string, appKey: string): void
  weila_setWebSock(webSock: string): void
  weila_getMsgDatas(
    sessionId: string,
    sessionType: number,
    fromMsgId: number,
    count: number,
  ): Promise<WL_IDbMsgData[]>
  weila_getSessionsFromDb(): Promise<WL_IDbSession[]>
  weila_getUserInfos(userIds: number[]): Promise<WL_IDbUserInfo[]>
  weila_setProfileResolver(resolver?: WL_ProfileResolver): void
  weila_sendTextMsg(sessionId: string, sessionType: number, text: string): Promise<boolean>
  weila_subscribe<T extends WL_SubscribeTopic>(
    topic: T,
    callback: WL_SubscribeMap[T]['callback'],
    options?: WL_SubscribeMap[T]['options'],
  ): () => void
  weila_onEvent(callback: WL_ExtEventCallback): void
  weila_logout(): Promise<boolean>
}

export interface TuiHost {
  core: TuiCorePort
  events: WlEventRecord[]
}

export type LoginField = 'appId' | 'appKey' | 'account' | 'password'

type FocusTarget = 'sessions' | 'composer' | 'saved' | LoginField

export const LOGIN_FIELDS: readonly LoginField[] = ['appId', 'appKey', 'account', 'password']

export interface TuiStore {
  auth: Accessor<AuthState>
  sessions: Accessor<WL_IDbSession[]>
  activeSession: Accessor<WL_IDbSession | undefined>
  messages: Accessor<WL_IDbMsgData[]>
  focus: Accessor<FocusTarget>
  eventCount: Accessor<number>
  notice: Accessor<string | undefined>
  synced: Accessor<boolean>
  senderNames: Accessor<Record<number, string>>
  draft: Accessor<string>
  savedAccounts: Accessor<SavedAccount[]>
  savedCursor: Accessor<number>
  defaults: Partial<LoginCredentials>
  submitLogin(credentials: LoginCredentials): void
  moveSessionCursor(delta: number): void
  selectSession(session: WL_IDbSession): void
  cycleFocus(direction: number): void
  setFocus(target: FocusTarget): void
  setDraft(text: string): void
  recallSent(direction: -1 | 1): void
  sendMessage(text: string): void
  moveSavedCursor(delta: number): void
  submitSavedLogin(index?: number): void
  removeSavedEntry(): void
}

const HISTORY_COUNT = 20
const SENT_HISTORY_LIMIT = 50

export function sameSession(a: WL_IDbSession | undefined, b: WL_IDbSession | undefined): boolean {
  return (
    a !== undefined &&
    b !== undefined &&
    a.sessionId === b.sessionId &&
    a.sessionType === b.sessionType
  )
}

function byAscendingMsgId(a: WL_IDbMsgData, b: WL_IDbMsgData): number {
  return a.msgId - b.msgId
}

function errorText(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isPrepareDone(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    'state' in value &&
    value.state === WL_DataPrepareState.PREPARE_SUCC_END
  )
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

export function installProfileResolvers(host: TuiHost): void {
  host.core.weila_setProfileResolver(async (userId: number) => {
    const [info] = await host.core.weila_getUserInfos([userId])

    return info?.nick ? { name: info.nick, avatar: info.avatar } : null
  })
}

export function createAppHost(host: TuiHost, options: AppOptions = {}): TuiStore {
  const hasSavedAccounts = (options.savedAccounts?.length ?? 0) > 0
  const [auth, setAuth] = createSignal<AuthState>({ status: 'ready' })
  const [sessions, setSessions] = createSignal<WL_IDbSession[]>([])
  const [activeSession, setActiveSession] = createSignal<WL_IDbSession | undefined>(undefined)
  const [messages, setMessages] = createSignal<WL_IDbMsgData[]>([])
  const [focus, setFocusSignal] = createSignal<FocusTarget>(hasSavedAccounts ? 'saved' : 'account')
  const [eventCount, setEventCount] = createSignal(0)
  const [notice, setNotice] = createSignal<string | undefined>(undefined)
  const [synced, setSynced] = createSignal(false)
  const [senderNames, setSenderNames] = createSignal<Record<number, string>>({})
  const [draft, setDraftSignal] = createSignal('')
  const [sentTexts, setSentTexts] = createSignal<string[]>([])
  const [savedAccounts, setSavedAccounts] = createSignal<SavedAccount[]>(
    options.savedAccounts ?? [],
  )
  const [savedCursor, setSavedCursor] = createSignal(0)

  let unsubscribeMessages: (() => void) | undefined
  let selectionToken = 0
  let recallIndex = Number.POSITIVE_INFINITY
  let draftBeforeRecall = ''
  const resolvedSenders = new Set<number>()

  function rememberSenders(incoming: WL_IDbMsgData[]): void {
    const myId = auth().user?.userId
    const unknown = [
      ...new Set(
        incoming
          .map((msg) => msg.senderId)
          .filter((senderId) => senderId !== myId && !resolvedSenders.has(senderId)),
      ),
    ]

    if (unknown.length === 0) return

    for (const senderId of unknown) resolvedSenders.add(senderId)

    host.core
      .weila_getUserInfos(unknown)
      .then((infos) => {
        const names: Record<number, string> = {}

        for (const info of infos) {
          if (info.nick) names[info.userId] = info.nick
        }

        if (Object.keys(names).length > 0) setSenderNames((current) => ({ ...current, ...names }))
      })
      .catch(() => {})
  }

  function mergeMessages(incoming: WL_IDbMsgData[]): void {
    rememberSenders(incoming)

    setMessages((current) => {
      const byMsgId = new Map(current.map((msg) => [msg.msgId, msg]))

      for (const msg of incoming) byMsgId.set(msg.msgId, msg)

      return [...byMsgId.values()].toSorted(byAscendingMsgId)
    })
  }

  function pullHistory(session: WL_IDbSession): void {
    const token = selectionToken

    host.core
      .weila_getMsgDatas(session.sessionId, session.sessionType, 0, HISTORY_COUNT)
      .then((history) => {
        if (token !== selectionToken) return

        mergeMessages(history)
      })
      .catch((error: unknown) => {
        if (token === selectionToken) setNotice(`历史消息加载失败: ${errorText(error)}`)
      })
  }

  function dropActiveSession(): void {
    unsubscribeMessages?.()
    unsubscribeMessages = undefined
    selectionToken++
    setActiveSession(undefined)
    setMessages([])
  }

  function selectSession(session: WL_IDbSession | undefined): void {
    if (!session || sameSession(session, activeSession())) return

    dropActiveSession()
    setActiveSession(session)

    const filter = { sessionId: session.sessionId, sessionType: session.sessionType }

    unsubscribeMessages = host.core.weila_subscribe(
      'messages',
      (msgData) => {
        mergeMessages([msgData])
      },
      { filter },
    )

    pullHistory(session)
  }

  function applySessions(list: WL_IDbSession[]): void {
    setSessions(list)

    const kept = list.find((session) => sameSession(session, activeSession()))

    if (kept) {
      setActiveSession(kept)
      pullHistory(kept)
      return
    }

    dropActiveSession()

    if (list.length > 0) selectSession(list[0])
  }

  async function enrichSessionsFromDb(retried: boolean): Promise<void> {
    const fromDb = await host.core.weila_getSessionsFromDb().catch(() => [])

    if (fromDb.length > 0) {
      applySessions(fromDb)
      return
    }

    if (!retried) {
      await delay(1500)
      await enrichSessionsFromDb(true)
    }
  }

  function refreshSessions(trigger: WL_IDbSession[]): void {
    applySessions(trigger)

    void enrichSessionsFromDb(false)
  }

  function wirePostLogin(): void {
    host.core.weila_onEvent((eventId, eventData) => {
      setEventCount(host.events.length)

      if (eventId === WL_ExtEventID.WL_EXT_DATA_PREPARE_IND && isPrepareDone(eventData)) {
        setSynced(true)
      }
    })

    host.core.weila_subscribe(
      'sessionList',
      (list) => {
        refreshSessions(list ?? [])
      },
      { immediately: true },
    )
  }

  function submitLogin(credentials: LoginCredentials): void {
    const current = auth()

    if (current.status === 'logging-in' || current.status === 'logged-in') return

    setSynced(false)
    setAuth({ status: 'logging-in' })

    if (credentials.appId !== '' && credentials.appKey !== '') {
      host.core.weila_setAuthInfo(credentials.appId, credentials.appKey)
    }

    if (credentials.webSock !== undefined && credentials.webSock !== '') {
      host.core.weila_setWebSock(credentials.webSock)
    }

    host.core
      .weila_login(credentials.account, credentials.password, options.countryCode ?? '0', {
        md5: options.md5 === true,
      })
      .then((user) => {
        setAuth({ status: 'logged-in', user })
        setFocusSignal('sessions')
        wirePostLogin()
        options.onLoginSuccess?.({
          appId: credentials.appId,
          appKey: credentials.appKey,
          account: credentials.account,
          password: credentials.password,
          countryCode: options.countryCode ?? '0',
          md5: options.md5 === true,
        })
      })
      .catch((error: unknown) => {
        setAuth({ status: 'error', error: errorText(error) })
      })
  }

  function moveSessionCursor(delta: number): void {
    const list = sessions()

    if (list.length === 0) return

    const index = list.findIndex((session) => sameSession(session, activeSession()))
    const next = index === -1 ? 0 : Math.min(list.length - 1, Math.max(0, index + delta))

    selectSession(list[next])
  }

  function cycleFocus(direction: number): void {
    if (auth().status === 'logged-in') {
      setFocusSignal(focus() === 'sessions' ? 'composer' : 'sessions')
      return
    }

    const targets: FocusTarget[] =
      savedAccounts().length > 0 ? ['saved', ...LOGIN_FIELDS] : [...LOGIN_FIELDS]
    const found = targets.indexOf(focus())
    const current = found === -1 ? 0 : found
    const next = (current + direction + targets.length) % targets.length

    setFocusSignal(targets[next])
  }

  function moveSavedCursor(delta: number): void {
    const list = savedAccounts()

    if (list.length === 0) return

    setSavedCursor(Math.min(list.length - 1, Math.max(0, savedCursor() + delta)))
  }

  function submitSavedLogin(index?: number): void {
    const entry = savedAccounts()[index ?? savedCursor()]

    if (entry === undefined) return

    submitLogin({
      appId: entry.appId,
      appKey: entry.appKey,
      account: entry.account,
      password: entry.password,
      webSock: entry.webSock,
    })
  }

  function removeSavedEntry(): void {
    const list = savedAccounts()
    const cursor = savedCursor()
    const entry = list[cursor]

    if (focus() !== 'saved' || entry === undefined) return

    const next = list.filter((item) => item !== entry)

    setSavedAccounts(next)
    setSavedCursor(Math.min(cursor, Math.max(next.length - 1, 0)))
    options.onRemoveSavedAccount?.({
      account: entry.account,
      appId: entry.appId,
      webSock: entry.webSock,
    })
  }

  function setFocus(target: FocusTarget): void {
    setFocusSignal(target)
  }

  function setDraft(text: string): void {
    recallIndex = Number.POSITIVE_INFINITY
    setDraftSignal(text)
  }

  function recallSent(direction: -1 | 1): void {
    const history = sentTexts()

    if (history.length === 0) return

    if (direction === -1) {
      if (recallIndex === Number.POSITIVE_INFINITY) {
        draftBeforeRecall = draft()
        recallIndex = history.length - 1
      } else if (recallIndex > 0) {
        recallIndex--
      }

      setDraftSignal(history[recallIndex])
      return
    }

    if (recallIndex === Number.POSITIVE_INFINITY) return

    recallIndex++

    if (recallIndex >= history.length) {
      recallIndex = Number.POSITIVE_INFINITY
      setDraftSignal(draftBeforeRecall)
      return
    }

    setDraftSignal(history[recallIndex])
  }

  function sendMessage(text: string): void {
    const session = activeSession()
    const content = text.trim()

    if (!session || content === '') return

    if (!synced()) {
      setNotice('会话数据同步中，请稍候再发')

      return
    }

    setNotice(undefined)
    setSentTexts((current) => [...current, content].slice(-SENT_HISTORY_LIMIT))

    host.core
      .weila_sendTextMsg(session.sessionId, session.sessionType, content)
      .then((sent) => {
        if (!sent) setNotice(`消息未送达 ${session.sessionName}`)
      })
      .catch((error: unknown) => {
        setNotice(`发送失败: ${errorText(error)}`)
      })
  }

  return {
    auth,
    sessions,
    activeSession,
    messages,
    focus,
    eventCount,
    notice,
    synced,
    senderNames,
    draft,
    savedAccounts,
    savedCursor,
    defaults: options.defaults ?? {},
    submitLogin,
    moveSessionCursor,
    selectSession,
    cycleFocus,
    setFocus,
    setDraft,
    recallSent,
    sendMessage,
    moveSavedCursor,
    submitSavedLogin,
    removeSavedEntry,
  }
}
