import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { array, assert, asyncProperty, constantFrom, integer, tuple, uniqueArray } from 'fast-check'
import { WL } from '../proto/pb-common-enums'
import type { WL_CoreInterface } from './internal-data'
import { createSessionModule } from './session'
import { createAudioPortFake, createRingPlayerFake } from '../test-support/audio-port-fakes'
import { WeilaDB } from '../database/db'
import {
  WL_IDbMsgDataStatus,
  WL_IDbMsgDataType,
  type WL_IDbMsgData,
  type WL_IDbSession,
} from '../database/db-data'

const LOGIN_USER_ID = 7
const SESSION_ID = '9001'
const SESSION_TYPE = WL.Common.SessionType.SESSION_TYPE_CORP_GROUP

type OperationKind = 'incoming' | 'outgoing' | 'read'

interface Operation {
  kind: OperationKind
  msgId: number
}

function makeMessage(msgId: number, senderId: number): WL_IDbMsgData {
  return {
    combo_id: `${SESSION_ID}_${SESSION_TYPE}_${msgId}`,
    senderId,
    sessionId: SESSION_ID,
    sessionType: SESSION_TYPE,
    msgId,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
    created: msgId,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    textData: `message ${msgId}`,
  }
}

type SessionModule = ReturnType<typeof createSessionModule>

function makeSessionModule(): SessionModule {
  const coreInterface: WL_CoreInterface = {
    sendExtEvent: vi.fn(),
    sendPbMsg: vi.fn(),
    rspPbMsg: vi.fn(),
    registerPbMsgHandler: vi.fn(),
    getLoginUserInfo: vi.fn(() => ({
      userId: LOGIN_USER_ID,
      weilaNum: '70000007',
      sex: 0,
      nick: 'tester',
      pinyinName: 'tester',
      avatar: '',
      status: 0,
      userType: 0,
      created: 0,
    })),
  }

  return createSessionModule(coreInterface, createAudioPortFake(), createRingPlayerFake(), {
    getServiceSession: vi.fn(async () => undefined),
    getGroupFromServer: vi.fn(async () => undefined),
  })
}

let userSeq = 0

function nextUserId(): string {
  userSeq += 1

  return String(920000 + userSeq)
}

function expectedUnread(operations: Operation[]): number {
  let readMsgId = 0
  let sessionExists = false
  const unread = new Set<number>()

  for (const operation of operations) {
    if (operation.kind === 'read') {
      if (!sessionExists) continue

      readMsgId = Math.max(readMsgId, operation.msgId)

      for (const msgId of unread) if (msgId <= readMsgId) unread.delete(msgId)
    } else {
      sessionExists = true

      if (operation.msgId > readMsgId) unread.add(operation.msgId)
    }
  }

  return unread.size
}

async function runScenario(operations: Operation[]): Promise<WL_IDbSession | undefined> {
  await WeilaDB.init(nextUserId(), 5)
  const sessionModule = makeSessionModule()

  for (const operation of operations) {
    if (operation.kind === 'read') {
      const index = sessionModule.findSessionIndex(SESSION_ID, SESSION_TYPE)
      await sessionModule.updateSessionReadLocally(index, operation.msgId)
      continue
    }

    const senderId = operation.kind === 'incoming' ? LOGIN_USER_ID + 1 : LOGIN_USER_ID
    const message = makeMessage(operation.msgId, senderId)

    await WeilaDB.getInstance().putMsgDatas([message])
    await sessionModule.updateSessionByNewMsgData(message)
  }

  return sessionModule
    .getSessionList()
    .find((session) => session.sessionId === SESSION_ID && session.sessionType === SESSION_TYPE)
}

const operationKinds = constantFrom<OperationKind>('incoming', 'read')

const operationList = array(tuple(integer({ min: 1, max: 12 }), operationKinds), {
  maxLength: 12,
}).map((pairs) => {
  const msgIds = pairs.map(([msgId]) => msgId).toSorted((left, right) => left - right)

  return pairs.map(([, kind], index) => ({ kind, msgId: msgIds[index] }))
})

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  WeilaDB.close()
})

describe('session unread invariants', () => {
  it('counts exactly the incoming messages newer than the read cursor', async () => {
    await assert(
      asyncProperty(operationList, async (operations) => {
        const session = await runScenario(operations)

        expect(session?.unreadCount ?? 0, JSON.stringify(operations)).toBe(
          expectedUnread(operations),
        )
      }),
      { numRuns: 30 },
    )
  })

  it('never increments the badge for outgoing messages', async () => {
    await assert(
      asyncProperty(
        uniqueArray(integer({ min: 1, max: 20 }), { minLength: 1, maxLength: 10 }),
        async (msgIds) => {
          const session = await runScenario(
            msgIds.map((msgId) => ({ kind: 'outgoing' as const, msgId })),
          )

          expect(session?.unreadCount ?? 0).toBe(0)
        },
      ),
      { numRuns: 10 },
    )
  })
})
