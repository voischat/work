import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { assert, asyncProperty, integer, uniqueArray } from 'fast-check'
import WeilaPbDispatcher from './pb-dispatcher'
import type { WLBuildMsgRet } from '../proto/pb-wrapper-data'

function buildMsg(seq: number): WLBuildMsgRet {
  return {
    resultCode: 0,
    weilaMsgHeader: {
      length: 0,
      version: 1,
      flag: 0,
      serviceID: 1,
      commandID: 1,
      seqNum: seq,
      reserved: 0,
    },
    reqData: new Uint8Array([seq]),
  }
}

function settled(promise: Promise<unknown>): Promise<string> {
  return promise.then(
    (value) => `ok:${JSON.stringify(value)}`,
    (error: Error) => `err:${error.message}`,
  )
}

describe('dispatcher correlation invariants', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('routes every response to the request that owns its sequence number', async () => {
    await assert(
      asyncProperty(
        uniqueArray(integer({ min: 1, max: 1000 }), { minLength: 1, maxLength: 6 }),
        integer({ min: 0, max: 1000 }),
        async (seqs, unknownSeq) => {
          const dispatcher = new WeilaPbDispatcher(vi.fn())
          const results = seqs.map((seq) => settled(dispatcher.sendPbMsg(buildMsg(seq))))

          if (!seqs.includes(unknownSeq)) {
            dispatcher.rspPbMsg(unknownSeq, 0, { accessToken: String(unknownSeq) })
          }

          for (const seq of seqs.toReversed()) {
            dispatcher.rspPbMsg(seq, 0, { accessToken: String(seq) })
            dispatcher.rspPbMsg(seq, 0, { accessToken: String(-seq) })
          }

          expect(await Promise.all(results)).toEqual(
            seqs.map((seq) => `ok:${JSON.stringify({ accessToken: String(seq) })}`),
          )
        },
      ),
      { numRuns: 50 },
    )
  })

  it('rejects only the requests whose own deadline has passed', async () => {
    await assert(
      asyncProperty(
        integer({ min: 1, max: 50 }),
        integer({ min: 1, max: 200 }),
        async (shortTimeout, advanceBy) => {
          const dispatcher = new WeilaPbDispatcher(vi.fn())
          const shortResult = settled(dispatcher.sendPbMsg(buildMsg(1), shortTimeout))
          const longResult = settled(dispatcher.sendPbMsg(buildMsg(2), 10_000))

          await vi.advanceTimersByTimeAsync(advanceBy)

          if (advanceBy >= shortTimeout) expect(await shortResult).toBe('err:消息超时')
          else dispatcher.rspPbMsg(1, 0, { accessToken: '1' })

          dispatcher.rspPbMsg(2, 0, { accessToken: '2' })

          expect(await longResult).toBe(`ok:${JSON.stringify({ accessToken: '2' })}`)
        },
      ),
      { numRuns: 50 },
    )
  })

  it('settles every request exactly once, by its deadline or by its response alone', async () => {
    await assert(
      asyncProperty(
        uniqueArray(integer({ min: 1, max: 200 }), { minLength: 1, maxLength: 8 }),
        integer({ min: 1, max: 400 }),
        async (timeouts, advanceBy) => {
          const dispatcher = new WeilaPbDispatcher(vi.fn())

          const results = timeouts.map((timeout, index) => ({
            seq: index + 1,
            timeout,
            result: settled(dispatcher.sendPbMsg(buildMsg(index + 1), timeout)),
          }))

          await vi.advanceTimersByTimeAsync(advanceBy)

          for (const entry of results) {
            dispatcher.rspPbMsg(entry.seq, 0, { accessToken: String(entry.seq) })

            if (entry.timeout <= advanceBy) {
              expect(await entry.result, `seq ${entry.seq}`).toBe('err:消息超时')
            } else {
              expect(await entry.result, `seq ${entry.seq}`).toBe(
                `ok:${JSON.stringify({ accessToken: String(entry.seq) })}`,
              )
            }
          }
        },
      ),
      { numRuns: 50 },
    )
  })
})
