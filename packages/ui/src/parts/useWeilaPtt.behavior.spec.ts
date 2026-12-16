import type { WeilaCore, WL_IDbSession } from '@vois/weila-sdk-core'
import { WL_IDbSessionStatus, WL_IDbSessionType } from '@vois/weila-sdk-core'
import { effectScope } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWeilaPtt } from './useWeilaPtt'

type PttCore = Pick<WeilaCore, 'weila_requestTalk' | 'weila_releaseTalk'>

class TestCore implements PttCore {
  public weila_requestTalk = vi.fn((_sessionId: string, _sessionType: number) =>
    Promise.resolve(true),
  )

  public weila_releaseTalk = vi.fn(() => Promise.resolve(true))
}

type PttErrorPayload = { session: WL_IDbSession; error?: unknown }

interface MountOptions {
  core?: PttCore | null
  session?: WL_IDbSession | null
  beforeStart?: () => boolean | Promise<boolean>
  onError?: (payload: PttErrorPayload) => void
}

function makeSession(): WL_IDbSession {
  return {
    combo_id_type: '1_1',
    sessionId: '1',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    sessionName: 'tester',
    sessionAvatar: '',
    readMsgId: 0,
    lastMsgId: 0,
    latestUpdate: 0,
    status: WL_IDbSessionStatus.SESSION_ACTIVATE,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })

  return { promise, resolve, reject }
}

function mountPtt(options: MountOptions = {}) {
  const scope = effectScope()
  let ptt!: ReturnType<typeof useWeilaPtt>

  scope.run(() => {
    ptt = useWeilaPtt({
      getCore: () => options.core ?? null,
      getSession: () => options.session ?? null,
      beforeStart: options.beforeStart,
      onError: options.onError,
    })
  })

  return { ptt, scope }
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useWeilaPtt start', () => {
  it('warns and stays idle when there is no core', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const core = new TestCore()
    const { ptt, scope } = mountPtt({ core: null, session: makeSession() })

    await ptt.start()

    expect(ptt.status.value).toBe('idle')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(core.weila_requestTalk).not.toHaveBeenCalled()
    scope.stop()
  })

  it('warns and stays idle when no session is selected', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const core = new TestCore()
    const { ptt, scope } = mountPtt({ core, session: null })

    await ptt.start()

    expect(ptt.status.value).toBe('idle')
    expect(warn).toHaveBeenCalledTimes(1)
    expect(core.weila_requestTalk).not.toHaveBeenCalled()
    scope.stop()
  })

  it('stays idle without requesting talk when beforeStart vetoes', async () => {
    const core = new TestCore()
    const onError = vi.fn<(payload: PttErrorPayload) => void>()
    const { ptt, scope } = mountPtt({
      core,
      session: makeSession(),
      beforeStart: () => false,
      onError,
    })

    await ptt.start()

    expect(ptt.status.value).toBe('idle')
    expect(core.weila_requestTalk).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
    scope.stop()
  })

  it('moves from processing to recording through an async gate that allows the start', async () => {
    const core = new TestCore()
    const session = makeSession()
    const pending = deferred<boolean>()
    core.weila_requestTalk.mockImplementation(() => pending.promise)
    const { ptt, scope } = mountPtt({ core, session, beforeStart: async () => true })

    const started = ptt.start()
    await vi.waitFor(() => expect(ptt.status.value).toBe('processing'))

    pending.resolve(true)
    await started

    expect(ptt.status.value).toBe('recording')
    expect(core.weila_requestTalk).toHaveBeenCalledWith(session.sessionId, session.sessionType)
    expect(core.weila_releaseTalk).not.toHaveBeenCalled()
    scope.stop()
  })

  it('reports a refused request to onError without an error and returns to idle', async () => {
    const core = new TestCore()
    const session = makeSession()
    const onError = vi.fn<(payload: PttErrorPayload) => void>()
    const pending = deferred<boolean>()
    core.weila_requestTalk.mockImplementation(() => pending.promise)
    const { ptt, scope } = mountPtt({ core, session, onError })

    const started = ptt.start()
    await vi.waitFor(() => expect(ptt.status.value).toBe('processing'))

    pending.resolve(false)
    await started

    expect(ptt.status.value).toBe('idle')
    expect(onError).toHaveBeenCalledTimes(1)
    const payload = onError.mock.calls[0]?.[0]
    expect(payload.session).toBe(session)
    expect(payload.error).toBeUndefined()
    scope.stop()
  })

  it('reports a thrown start failure to onError, logs it and returns to idle', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const core = new TestCore()
    const session = makeSession()
    const onError = vi.fn<(payload: PttErrorPayload) => void>()
    const thrown = new Error('talk refused')
    core.weila_requestTalk.mockRejectedValue(thrown)
    const { ptt, scope } = mountPtt({ core, session, onError })

    await ptt.start()

    expect(ptt.status.value).toBe('idle')
    expect(onError).toHaveBeenCalledTimes(1)
    const payload = onError.mock.calls[0]?.[0]
    expect(payload.session).toBe(session)
    expect(payload.error).toBe(thrown)
    expect(logged).toHaveBeenCalledTimes(1)
    scope.stop()
  })
})

describe('useWeilaPtt stop', () => {
  it('does not release talk while idle', async () => {
    const core = new TestCore()
    const { ptt, scope } = mountPtt({ core, session: makeSession() })

    await ptt.stop()

    expect(ptt.status.value).toBe('idle')
    expect(core.weila_releaseTalk).not.toHaveBeenCalled()
    scope.stop()
  })

  it('moves through processing back to idle after releasing talk', async () => {
    const core = new TestCore()
    const { ptt, scope } = mountPtt({ core, session: makeSession() })

    await ptt.start()
    expect(ptt.status.value).toBe('recording')

    const stopped = ptt.stop()
    expect(ptt.status.value).toBe('processing')

    await stopped
    expect(ptt.status.value).toBe('idle')
    expect(core.weila_releaseTalk).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('logs a failed release and still returns to idle', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const core = new TestCore()
    core.weila_releaseTalk.mockRejectedValue(new Error('release failed'))
    const { ptt, scope } = mountPtt({ core, session: makeSession() })

    await ptt.start()
    await ptt.stop()

    expect(ptt.status.value).toBe('idle')
    expect(logged).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('does not report onError when a start fails while a stop is still in flight', async () => {
    const core = new TestCore()
    const session = makeSession()
    const onError = vi.fn<(payload: PttErrorPayload) => void>()
    const requestTalk = deferred<boolean>()
    const releaseTalk = deferred<boolean>()
    core.weila_requestTalk.mockImplementation(() => requestTalk.promise)
    core.weila_releaseTalk.mockImplementation(() => releaseTalk.promise)
    const { ptt, scope } = mountPtt({ core, session, onError })

    const started = ptt.start()
    await vi.waitFor(() => expect(ptt.status.value).toBe('processing'))

    const stopped = ptt.stop()
    expect(ptt.status.value).toBe('processing')

    requestTalk.resolve(false)
    await vi.waitFor(() => expect(ptt.status.value).toBe('idle'))
    expect(onError).not.toHaveBeenCalled()

    releaseTalk.resolve(true)
    await Promise.all([started, stopped])

    expect(ptt.status.value).toBe('idle')
    expect(onError).not.toHaveBeenCalled()
    scope.stop()
  })
})

describe('useWeilaPtt toggle', () => {
  it('starts talk when idle', async () => {
    const core = new TestCore()
    const { ptt, scope } = mountPtt({ core, session: makeSession() })

    await ptt.toggle()

    expect(ptt.status.value).toBe('recording')
    expect(core.weila_requestTalk).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('releases talk when not idle', async () => {
    const core = new TestCore()
    const { ptt, scope } = mountPtt({ core, session: makeSession() })

    await ptt.toggle()
    await ptt.toggle()

    expect(ptt.status.value).toBe('idle')
    expect(core.weila_releaseTalk).toHaveBeenCalledTimes(1)
    scope.stop()
  })
})
