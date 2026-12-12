import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it } from 'vitest'
import { assert, asyncProperty, integer, uniqueArray } from 'fast-check'
import Long from 'long'
import { WL } from '../proto/weilapb'
import { TextMsgDataParser } from '../proto/pb-textmsg-parser'
import { WeilaDB } from './db'
import { WL_IDbMsgDataStatus, WL_IDbMsgDataType, type WL_IDbMsgData } from './db-data'

const SESSION_ID = '9001'
const SESSION_TYPE = 18
const DB_VERSION = 5
const RUNS = 40

let userSeq = 0

function nextUserId(): string {
  userSeq += 1

  return String(910000 + userSeq)
}

function makeMessage(msgId: number, overrides: Partial<WL_IDbMsgData> = {}): WL_IDbMsgData {
  const message: WL_IDbMsgData = {
    combo_id: `${SESSION_ID}_${SESSION_TYPE}_${msgId}`,
    senderId: 7,
    sessionId: SESSION_ID,
    sessionType: SESSION_TYPE,
    msgId,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
    created: msgId,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    textData: `message ${msgId}`,
  }

  return Object.assign(message, overrides)
}

async function openFreshDb(): Promise<WeilaDB> {
  await WeilaDB.init(nextUserId(), DB_VERSION)

  return WeilaDB.getInstance()
}

function expectedRange(rows: WL_IDbMsgData[], fromMsgId: number, count: number): WL_IDbMsgData[] {
  return rows
    .filter(
      (row) =>
        row.sessionId === SESSION_ID &&
        row.sessionType === SESSION_TYPE &&
        row.msgId < fromMsgId &&
        row.msgType !== WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE,
    )
    .toSorted((left, right) => right.msgId - left.msgId)
    .slice(0, count)
}

afterEach(() => {
  WeilaDB.close()
})

describe('message database invariants', () => {
  it('returns exactly the newest messages strictly below the cursor', async () => {
    await assert(
      asyncProperty(
        uniqueArray(integer({ min: 1, max: 500 }), { maxLength: 60 }),
        integer({ min: 0, max: 520 }),
        integer({ min: 0, max: 30 }),
        async (msgIds, fromMsgId, count) => {
          const db = await openFreshDb()

          const rows = msgIds.map((msgId) => makeMessage(msgId))

          await db.putMsgDatas(rows.toReversed())

          const actual = await db.getMsgDatasWithRange(SESSION_ID, SESSION_TYPE, fromMsgId, count)

          expect(actual.map((row) => row.msgId)).toEqual(
            expectedRange(rows, fromMsgId, count).map((row) => row.msgId),
          )
        },
      ),
      { numRuns: RUNS },
    )
  })

  it('is idempotent when the same batch is written twice', async () => {
    await assert(
      asyncProperty(
        uniqueArray(integer({ min: 1, max: 200 }), { maxLength: 30 }),
        async (msgIds) => {
          const db = await openFreshDb()

          const rows = msgIds.map((msgId) => makeMessage(msgId))

          const firstKeys = await db.putMsgDatas(rows)
          const secondKeys = await db.putMsgDatas(rows)
          const stored = await db.getMsgDatasWithRange(SESSION_ID, SESSION_TYPE, 201, 100)

          expect(secondKeys).toEqual(firstKeys)
          expect(stored.map((row) => row.msgId).toSorted((left, right) => left - right)).toEqual(
            msgIds.toSorted((left, right) => left - right),
          )
        },
      ),
      { numRuns: RUNS },
    )
  })

  it('hides withdrawn messages from range queries', async () => {
    await assert(
      asyncProperty(
        uniqueArray(integer({ min: 1, max: 200 }), { maxLength: 20 }),
        async (msgIds) => {
          const db = await openFreshDb()

          const rows = msgIds.map((msgId) =>
            makeMessage(msgId, { msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE }),
          )

          await db.putMsgDatas(rows)

          expect(await db.getMsgDatasWithRange(SESSION_ID, SESSION_TYPE, 201, 100)).toEqual([])
        },
      ),
      { numRuns: RUNS },
    )
  })

  it('keeps the full unread count when a session is refreshed from the server', async () => {
    const db = await openFreshDb()

    await db.putMsgDatas([1, 2, 3, 4].map((msgId) => makeMessage(msgId)))

    const textData = TextMsgDataParser.encodeSessionTextMsg({
      dataType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
      data: 'latest',
    })

    const loginUserId = WeilaDB.getInstance().loginUserId

    const [session] = await db.convertFromSessionRaw([
      {
        sessionId: Long.fromString(SESSION_ID),
        sessionType: SESSION_TYPE,
        readMsgId: 0,
        latestMsgData: {
          sessionId: Long.fromString(SESSION_ID),
          sessionType: SESSION_TYPE,
          senderId: loginUserId + 1,
          msgId: 5,
          msgType: WL.Session.MessageType.MSG_TYPE_TEXT,
          textData,
          created: Long.fromNumber(5),
        },
      },
    ])

    expect(session?.unreadCount).toBe(5)
  })

  it('keeps users in separate databases', async () => {
    const firstUser = nextUserId()

    await WeilaDB.init(firstUser, DB_VERSION)
    await WeilaDB.getInstance().putMsgDatas([makeMessage(1)])
    WeilaDB.close()

    await WeilaDB.init(nextUserId(), DB_VERSION)
    expect(
      await WeilaDB.getInstance().getMsgDatasWithRange(SESSION_ID, SESSION_TYPE, 10, 10),
    ).toEqual([])
    WeilaDB.close()

    await WeilaDB.init(firstUser, DB_VERSION)
    expect(
      (await WeilaDB.getInstance().getMsgDatasWithRange(SESSION_ID, SESSION_TYPE, 10, 10)).map(
        (row) => row.msgId,
      ),
    ).toEqual([1])
  })
})
