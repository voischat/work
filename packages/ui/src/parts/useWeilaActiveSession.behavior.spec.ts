import type { WL_IDbSession } from '@vois/weila-sdk-core'
import { WL_IDbSessionType } from '@vois/weila-sdk-core'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWeilaActiveSession } from './useWeilaActiveSession'

type SessionLike = Pick<WL_IDbSession, 'sessionId' | 'sessionType'>

class TestCore {
  readonly setActiveCalls: Array<[string, number]> = []
  clearCount = 0
  private setActiveResult: Promise<boolean> = Promise.resolve(true)

  weila_setActiveSession(sessionId: string, sessionType: number): Promise<boolean> {
    this.setActiveCalls.push([sessionId, sessionType])
    return this.setActiveResult
  }

  weila_clearActiveSession(): void {
    this.clearCount += 1
  }

  failNextSetActive(error: unknown): void {
    this.setActiveResult = Promise.reject(error)
  }
}

function makeSession(sessionId = '77'): SessionLike {
  return { sessionId, sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE }
}

function mountPart(
  initial: { core?: TestCore | null; session?: SessionLike | null; invalid?: boolean } = {},
) {
  const coreRef = shallowRef<TestCore | null>(initial.core ?? null)
  const sessionRef = shallowRef<SessionLike | null>(initial.session ?? null)
  const invalidRef = ref(initial.invalid ?? false)
  const scope = effectScope()

  scope.run(() => {
    useWeilaActiveSession({
      getCore: () => coreRef.value,
      getSession: () => sessionRef.value,
      invalid: () => invalidRef.value,
    })
  })

  return { coreRef, sessionRef, invalidRef, scope }
}

describe('useWeilaActiveSession', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('sets the selected session as active on mount', () => {
    const core = new TestCore()
    const { scope } = mountPart({ core, session: makeSession() })

    expect(core.setActiveCalls).toEqual([['77', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE]])
    expect(core.clearCount).toBe(0)

    scope.stop()
  })

  it('sets the active session once the core and session arrive after mount', async () => {
    const core = new TestCore()
    const { coreRef, sessionRef, scope } = mountPart()

    coreRef.value = core
    sessionRef.value = makeSession()
    await nextTick()

    expect(core.setActiveCalls).toEqual([['77', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE]])

    scope.stop()
  })

  it('clears the active session when the selected session becomes invalid', async () => {
    const core = new TestCore()
    const { invalidRef, scope } = mountPart({ core, session: makeSession() })

    invalidRef.value = true
    await nextTick()

    expect(core.clearCount).toBe(1)
    expect(core.setActiveCalls).toHaveLength(1)

    scope.stop()
  })

  it('clears the active session when the selection is removed', async () => {
    const core = new TestCore()
    const { sessionRef, scope } = mountPart({ core, session: makeSession() })

    sessionRef.value = null
    await nextTick()

    expect(core.clearCount).toBe(1)

    scope.stop()
  })

  it('leaves the previous core untouched when the core is removed', async () => {
    const core = new TestCore()
    const { coreRef, scope } = mountPart({ core, session: makeSession() })

    coreRef.value = null
    await nextTick()

    expect(core.setActiveCalls).toHaveLength(1)
    expect(core.clearCount).toBe(0)

    scope.stop()
  })

  it('re-sets the active session on the replacement core without clearing the old one', async () => {
    const firstCore = new TestCore()
    const { coreRef, scope } = mountPart({ core: firstCore, session: makeSession() })

    const secondCore = new TestCore()
    coreRef.value = secondCore
    await nextTick()

    expect(secondCore.setActiveCalls).toEqual([['77', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE]])
    expect(firstCore.setActiveCalls).toHaveLength(1)
    expect(firstCore.clearCount).toBe(0)

    scope.stop()
  })

  it('clears the active session on the core when the scope is disposed', () => {
    const core = new TestCore()
    const { scope } = mountPart({ core, session: makeSession() })

    scope.stop()

    expect(core.clearCount).toBe(1)
    expect(core.setActiveCalls).toHaveLength(1)
  })

  it('reports a failed setActiveSession through console.error instead of surfacing it', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    const failure = new Error('set failed')
    const core = new TestCore()
    const { sessionRef, scope } = mountPart({ core, session: makeSession() })

    core.failNextSetActive(failure)
    sessionRef.value = makeSession('78')
    await nextTick()

    expect(core.setActiveCalls).toHaveLength(2)
    expect(errorSpy).toHaveBeenCalledWith(
      expect.stringContaining('[Weila:UI:useWeilaActiveSession]'),
      failure,
    )

    scope.stop()
  })
})
