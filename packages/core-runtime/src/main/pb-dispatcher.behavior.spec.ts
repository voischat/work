import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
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

function outcome(promise: Promise<any>): Promise<string> {
  return promise.then(
    (value) => `resolved:${JSON.stringify(value)}`,
    (error: Error) => error.message,
  )
}

describe('WeilaPbDispatcher', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('sends synchronously through the injected poster in call order', () => {
    const poster = vi.fn()
    const dispatcher = new WeilaPbDispatcher(poster)

    void dispatcher.sendPbMsg(buildMsg(7))
    void dispatcher.sendPbMsg(buildMsg(8))
    void dispatcher.sendPbMsg(buildMsg(9))

    expect(poster).toHaveBeenCalledTimes(3)
    expect(poster).toHaveBeenNthCalledWith(1, new Uint8Array([7]))
    expect(poster).toHaveBeenNthCalledWith(2, new Uint8Array([8]))
    expect(poster).toHaveBeenNthCalledWith(3, new Uint8Array([9]))
  })

  it('resolves on the matching rsp', async () => {
    const poster = vi.fn()
    const dispatcher = new WeilaPbDispatcher(poster)

    const pending = dispatcher.sendPbMsg(buildMsg(7))

    dispatcher.rspPbMsg(7, 0, true)

    await expect(pending).resolves.toBe(true)
  })

  it('rejects with the RET_CODE message shape on a non-zero result code', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const settled = outcome(dispatcher.sendPbMsg(buildMsg(3)))

    dispatcher.rspPbMsg(3, 105, null)

    expect(await settled).toBe('RET_CODE:105-MESSAGE:账号或密码错误(设备不再自动登录):END')
  })

  it('ignores a response for an unknown seq', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const settled = outcome(dispatcher.sendPbMsg(buildMsg(5)))

    dispatcher.rspPbMsg(999, 0, null)
    dispatcher.rspPbMsg(5, 0, true)

    expect(await settled).toBe('resolved:true')
  })

  it('rejects with 消息超时 at the entry deadline and keeps fresh ones waiting', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const shortWait = outcome(dispatcher.sendPbMsg(buildMsg(1), 20))
    const longWait = outcome(dispatcher.sendPbMsg(buildMsg(2), 60000))
    await vi.advanceTimersByTimeAsync(100)

    expect(await shortWait).toBe('消息超时')

    dispatcher.rspPbMsg(2, 0, true)

    expect(await longWait).toBe('resolved:true')
  })

  it('honors the default 6000ms deadline and a caller override', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const defaultWait = outcome(dispatcher.sendPbMsg(buildMsg(1)))
    const overrideWait = outcome(dispatcher.sendPbMsg(buildMsg(2), 30000))

    await vi.advanceTimersByTimeAsync(5999)

    dispatcher.rspPbMsg(1, 0, true)
    dispatcher.rspPbMsg(2, 0, true)

    expect(await defaultWait).toBe('resolved:true')
    expect(await overrideWait).toBe('resolved:true')

    const defaultLate = outcome(dispatcher.sendPbMsg(buildMsg(3)))
    const overrideLate = outcome(dispatcher.sendPbMsg(buildMsg(4), 30000))

    expect(vi.getTimerCount()).toBe(2)

    await vi.advanceTimersByTimeAsync(6000)

    expect(await defaultLate).toBe('消息超时')

    await vi.advanceTimersByTimeAsync(24000)

    expect(await overrideLate).toBe('消息超时')
  })

  it('rejects when weilaMsgHeader is missing without touching the transport', async () => {
    const poster = vi.fn()
    const dispatcher = new WeilaPbDispatcher(poster)

    const settled = outcome(dispatcher.sendPbMsg({ resultCode: -1 }))

    expect(await settled).toBe('构建PB消息失败')
    expect(poster).not.toHaveBeenCalled()
  })

  it('settles exactly once when the deadline fires before a late response', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const settled = outcome(dispatcher.sendPbMsg(buildMsg(1), 20))
    await vi.advanceTimersByTimeAsync(100)

    dispatcher.rspPbMsg(1, 0, true)

    expect(await settled).toBe('消息超时')
  })

  it('keeps a resolved wait settled when its deadline passes afterwards', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const settled = outcome(dispatcher.sendPbMsg(buildMsg(1), 20))

    dispatcher.rspPbMsg(1, 0, true)
    await vi.advanceTimersByTimeAsync(100)

    expect(await settled).toBe('resolved:true')
  })

  it('keeps a timed-out wait settled when rejectAll runs afterwards', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const first = outcome(dispatcher.sendPbMsg(buildMsg(1), 20))
    const second = outcome(dispatcher.sendPbMsg(buildMsg(2)))
    await vi.advanceTimersByTimeAsync(100)

    dispatcher.rejectAll('网络失去连接')

    expect(await first).toBe('消息超时')
    expect(await second).toBe('网络失去连接')
  })

  it('does not let a reused seq inherit the previous request timer', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const stale = outcome(dispatcher.sendPbMsg(buildMsg(7), 20))

    dispatcher.rspPbMsg(7, 0, true)
    expect(await stale).toBe('resolved:true')

    const reused = outcome(dispatcher.sendPbMsg(buildMsg(7), 60000))
    await vi.advanceTimersByTimeAsync(100)

    dispatcher.rspPbMsg(7, 0, true)

    expect(await reused).toBe('resolved:true')
  })

  it('rejects every wait when the network drops', async () => {
    const dispatcher = new WeilaPbDispatcher(vi.fn())

    const first = outcome(dispatcher.sendPbMsg(buildMsg(1)))
    const second = outcome(dispatcher.sendPbMsg(buildMsg(2)))

    dispatcher.rejectAll('网络失去连接')

    expect(await first).toBe('网络失去连接')
    expect(await second).toBe('网络失去连接')
  })
})
