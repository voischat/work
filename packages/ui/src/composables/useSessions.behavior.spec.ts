import type { WL_ExtEventPayload, WL_IDbMsgData, WL_IDbSession } from '@vois/weila-sdk-core'
import type { BatchSessionProfileResolver, SessionsEventCallback } from './useSessions'
import type { EffectScope } from 'vue'
import {
  WL_DataPrepareState,
  WL_ExtEventID,
  WL_IDbMsgDataStatus,
  WL_IDbMsgDataType,
  WL_IDbSessionStatus,
  WL_IDbSessionType,
} from '@vois/weila-sdk-core'
import { effectScope, nextTick, shallowRef } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useSessions } from './useSessions'

const pttPacket = {
  seq: 0,
  seqInPackage: 0,
  sourceType: 0,
  frameCount: 0,
  mark: 0,
  data: new Uint8Array(),
}

const messageBase = {
  combo_id: '80001922_18_0',
  senderId: 1,
  sessionId: '80001922',
  sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
  msgId: 0,
  created: 0,
  autoReply: 0,
  status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
} as const

const textPayload = {
  ...messageBase,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
  textData: 'hello',
} satisfies WL_IDbMsgData

const pttPayload = {
  ...messageBase,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE,
  pttData: pttPacket,
} satisfies WL_IDbMsgData

const audioPttPayload = {
  ...messageBase,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
  audioData: { frameCount: 1 },
  pttData: pttPacket,
} satisfies WL_IDbMsgData

function makeSession(
  sessionId: string,
  sessionType: WL_IDbSession['sessionType'],
  latestUpdate: number,
): WL_IDbSession {
  return {
    combo_id_type: `${sessionId}_${sessionType}`,
    sessionId,
    sessionType,
    sessionName: `session ${sessionId}`,
    sessionAvatar: '',
    readMsgId: 0,
    lastMsgId: 0,
    latestUpdate,
    status: WL_IDbSessionStatus.SESSION_ACTIVATE,
  }
}

class SessionsCore {
  dbSessions: WL_IDbSession[] = []
  private handlers: SessionsEventCallback[] = []

  weila_onEvent = (handler: SessionsEventCallback): void => {
    this.handlers.push(handler)
  }

  weila_offEvent = (handler: SessionsEventCallback): void => {
    this.handlers = this.handlers.filter((registered) => registered !== handler)
  }

  weila_getSessions = vi.fn((): WL_IDbSession[] => this.dbSessions)
  weila_getSessionsFromDb = vi.fn(async (): Promise<WL_IDbSession[]> => [...this.dbSessions])
  weila_updateSessionProfile = vi.fn(async (): Promise<WL_IDbSession | undefined> => undefined)

  get firstHandler(): SessionsEventCallback | undefined {
    return this.handlers[0]
  }

  get listenerCount(): number {
    return this.handlers.length
  }

  emit(eventId: WL_ExtEventID, eventData?: WL_ExtEventPayload): void {
    for (const handler of this.handlers.slice()) handler(eventId, eventData)
  }
}

const scopes: EffectScope[] = []

function mountSessions(
  core: SessionsCore,
  batchResolveProfiles?: () => BatchSessionProfileResolver | undefined,
) {
  const coreRef = shallowRef<SessionsCore | null>(core)
  const scope = effectScope()
  scopes.push(scope)

  let chat!: ReturnType<typeof useSessions>
  scope.run(() => {
    chat = useSessions(
      () => coreRef.value,
      batchResolveProfiles ? () => batchResolveProfiles() : undefined,
    )
  })

  return { chat, coreRef, scope }
}

async function settle() {
  for (let i = 0; i < 8; i++) await Promise.resolve()
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  vi.useRealTimers()
})

describe('useSessions first pull', () => {
  it('pulls sessions from the database when the prepare-complete event lands', async () => {
    const core = new SessionsCore()
    const { chat } = mountSessions(core)
    await settle()

    expect(core.weila_getSessionsFromDb).not.toHaveBeenCalled()

    core.dbSessions = [makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)]
    core.emit(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, {
      state: WL_DataPrepareState.PREPARE_SUCC_END,
      msg: '',
    })

    expect(chat.loading.value).toBe(true)

    await settle()

    expect(chat.loading.value).toBe(false)
    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(1)
    expect(chat.sessions.value.map((session) => session.sessionId)).toEqual(['80001922'])
  })

  it('ignores prepare events that do not carry the success-final state', async () => {
    const core = new SessionsCore()
    const { chat } = mountSessions(core)
    await settle()

    core.emit(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, {
      state: WL_DataPrepareState.START_PREPARING,
      msg: '',
    })
    core.emit(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, undefined)
    await settle()

    expect(core.weila_getSessionsFromDb).not.toHaveBeenCalled()
    expect(chat.sessions.value).toEqual([])

    core.dbSessions = [makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)]
    core.emit(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, {
      state: WL_DataPrepareState.PREPARE_SUCC_END,
      msg: '',
    })
    await settle()

    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(1)
    expect(chat.sessions.value).toHaveLength(1)
  })
})

describe('useSessions background refresh', () => {
  it('collapses a burst of refresh events into one debounced silent fetch', async () => {
    const core = new SessionsCore()
    core.dbSessions = [makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)]
    const { chat } = mountSessions(core)
    await settle()

    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(1)

    core.dbSessions = [
      makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 300),
      makeSession('70001598', WL_IDbSessionType.SESSION_GROUP_TYPE, 200),
    ]
    core.emit(WL_ExtEventID.WL_EXT_NEW_SESSION_OPEN_IND)
    core.emit(WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND, textPayload)
    core.emit(WL_ExtEventID.WL_EXT_SESSION_UPDATED_IND, textPayload)
    core.emit(WL_ExtEventID.WL_EXT_MSG_SEND_IND)
    core.emit(WL_ExtEventID.WL_EXT_GROUP_MODIFIED_IND)

    vi.advanceTimersByTime(199)
    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(1)
    await settle()

    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(2)
    expect(chat.loading.value).toBe(false)
    expect(chat.sessions.value.map((session) => session.sessionId)).toEqual([
      '80001922',
      '70001598',
    ])
  })

  it('schedules a new refresh for events arriving after the previous one fired', async () => {
    const core = new SessionsCore()
    core.dbSessions = [makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)]
    const { chat } = mountSessions(core)
    await settle()

    core.dbSessions = [
      makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 300),
      makeSession('70001598', WL_IDbSessionType.SESSION_GROUP_TYPE, 200),
    ]
    core.emit(WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND, textPayload)
    vi.advanceTimersByTime(200)
    await settle()

    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(2)

    core.dbSessions = [
      makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 300),
      makeSession('70001598', WL_IDbSessionType.SESSION_GROUP_TYPE, 400),
    ]
    core.emit(WL_ExtEventID.WL_EXT_MSG_SEND_IND)
    vi.advanceTimersByTime(200)
    await settle()

    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(3)
    expect(chat.sessions.value.map((session) => session.sessionId)).toEqual([
      '70001598',
      '80001922',
    ])
  })

  it('skips realtime PTT payloads for message-received and session-updated events', async () => {
    const core = new SessionsCore()
    core.dbSessions = [makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)]
    mountSessions(core)
    await settle()

    core.emit(WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND, pttPayload)
    vi.advanceTimersByTime(200)
    await settle()
    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(1)

    core.emit(WL_ExtEventID.WL_EXT_SESSION_UPDATED_IND, audioPttPayload)
    vi.advanceTimersByTime(200)
    await settle()
    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(1)

    core.emit(WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND, textPayload)
    vi.advanceTimersByTime(200)
    await settle()
    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(2)

    core.emit(WL_ExtEventID.WL_EXT_NEW_SESSION_OPEN_IND, pttPayload)
    vi.advanceTimersByTime(200)
    await settle()
    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(3)
  })
})

describe('useSessions profile resolution', () => {
  it('writes resolved profiles back through the core and marks invalid sessions', async () => {
    const core = new SessionsCore()
    const personal = makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)
    const group = makeSession('70001598', WL_IDbSessionType.SESSION_GROUP_TYPE, 200)
    core.dbSessions = [personal, group]

    const personalKey = `${personal.sessionId}_${personal.sessionType}`
    const groupKey = `${group.sessionId}_${group.sessionType}`
    const resolveProfiles = vi.fn(
      async (_fetched: WL_IDbSession[]) =>
        new Map([
          [personalKey, { sessionName: 'QA Buddy', sessionAvatar: 'avatar.png', memberCount: 5 }],
          [groupKey, { invalid: true }],
        ]),
    )
    const { chat } = mountSessions(core, () => resolveProfiles)
    await settle()

    expect(resolveProfiles).toHaveBeenCalledTimes(1)
    expect(resolveProfiles.mock.calls[0]?.[0].map((session) => session.sessionId)).toEqual([
      '80001922',
      '70001598',
    ])
    expect(core.weila_updateSessionProfile).toHaveBeenCalledTimes(1)
    expect(core.weila_updateSessionProfile).toHaveBeenCalledWith(
      '80001922',
      WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      { sessionName: 'QA Buddy', sessionAvatar: 'avatar.png', memberCount: 5 },
    )
    expect([...chat.invalidSessionKeys]).toEqual([groupKey])
    expect(chat.loading.value).toBe(false)
  })

  it('does not resolve profiles again for the same sessions within the 60s window', async () => {
    const core = new SessionsCore()
    const personal = makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)
    core.dbSessions = [personal]
    const profiles = new Map([[`${personal.sessionId}_${personal.sessionType}`, { invalid: true }]])
    const resolveProfiles: BatchSessionProfileResolver = vi.fn(async () => profiles)
    const { chat } = mountSessions(core, () => resolveProfiles)
    await settle()

    expect([...chat.invalidSessionKeys]).toEqual([`${personal.sessionId}_${personal.sessionType}`])

    await chat.refresh()
    await settle()

    expect(core.weila_getSessionsFromDb).toHaveBeenCalledTimes(2)
    expect(resolveProfiles).toHaveBeenCalledTimes(1)
    expect([...chat.invalidSessionKeys]).toEqual([`${personal.sessionId}_${personal.sessionType}`])
  })

  it('re-resolves profiles after the 60s window expires and clears stale invalid marks', async () => {
    const core = new SessionsCore()
    const personal = makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)
    const group = makeSession('70001598', WL_IDbSessionType.SESSION_GROUP_TYPE, 200)
    core.dbSessions = [personal, group]
    const profiles = new Map<string, { invalid?: boolean; sessionName?: string }>([
      [`${personal.sessionId}_${personal.sessionType}`, { sessionName: 'QA Buddy' }],
      [`${group.sessionId}_${group.sessionType}`, { invalid: true }],
    ])
    const resolveProfiles: BatchSessionProfileResolver = vi.fn(async () => profiles)
    const { chat } = mountSessions(core, () => resolveProfiles)
    await settle()

    expect([...chat.invalidSessionKeys]).toEqual([`${group.sessionId}_${group.sessionType}`])

    profiles.set(`${group.sessionId}_${group.sessionType}`, {})
    vi.advanceTimersByTime(60_000)
    await chat.refreshSilently()
    await settle()

    expect(resolveProfiles).toHaveBeenCalledTimes(2)
    expect([...chat.invalidSessionKeys]).toEqual([])
  })
})

describe('useSessions core binding', () => {
  it('rebinds events to the new core and unbinds the old one when the core is replaced', async () => {
    const coreA = new SessionsCore()
    coreA.dbSessions = [makeSession('80001922', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100)]
    const { chat, coreRef } = mountSessions(coreA)
    await settle()

    expect(coreA.weila_getSessionsFromDb).toHaveBeenCalledTimes(1)

    const handlerA = coreA.firstHandler
    coreA.emit(WL_ExtEventID.WL_EXT_MSG_SEND_IND)

    const coreB = new SessionsCore()
    coreRef.value = coreB
    await nextTick()

    expect(coreA.listenerCount).toBe(0)
    expect(coreB.listenerCount).toBe(1)
    expect(coreB.firstHandler).toBe(handlerA)

    vi.advanceTimersByTime(200)
    await settle()
    expect(coreB.weila_getSessionsFromDb).not.toHaveBeenCalled()

    coreB.emit(WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND, textPayload)
    vi.advanceTimersByTime(200)
    await settle()
    expect(coreB.weila_getSessionsFromDb).toHaveBeenCalledTimes(1)
    expect(chat.loading.value).toBe(false)
  })
})

describe('useSessions output order', () => {
  it('sorts sessions by latestUpdate descending and splits personal from group sessions', async () => {
    const core = new SessionsCore()
    core.dbSessions = [
      makeSession('a', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 100),
      makeSession('b', WL_IDbSessionType.SESSION_GROUP_TYPE, 500),
      makeSession('c', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 300),
      makeSession('d', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 0),
    ]
    const { chat } = mountSessions(core)
    await settle()

    expect(chat.sessions.value.map((session) => session.sessionId)).toEqual(['b', 'c', 'a', 'd'])
    expect(chat.personalSessions.value.map((session) => session.sessionId)).toEqual(['c', 'a', 'd'])
    expect(chat.groupSessions.value.map((session) => session.sessionId)).toEqual(['b'])
  })
})
