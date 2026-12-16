import type { WL_IDbSession } from '@vois/weila-sdk-core'
import { WL_IDbSessionStatus, WL_IDbSessionType } from '@vois/weila-sdk-core'
import { effectScope } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWeilaSessionCrud } from './useWeilaSessionCrud'

class TestCore {
  readonly deleteCalls: Array<[string, number]> = []
  deleteHandler: (sessionId: string, sessionType: number) => Promise<boolean> = () =>
    Promise.resolve(true)

  weila_deleteSession(sessionId: string, sessionType: number): Promise<boolean> {
    this.deleteCalls.push([sessionId, sessionType])
    return this.deleteHandler(sessionId, sessionType)
  }
}

function makeSession(sessionId = '77'): WL_IDbSession {
  return {
    combo_id_type: `${sessionId}_${WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE}`,
    sessionId,
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    sessionName: 'tester',
    sessionAvatar: '',
    readMsgId: 0,
    lastMsgId: 0,
    latestUpdate: 0,
    status: WL_IDbSessionStatus.SESSION_ACTIVATE,
  }
}

function mountCrud(
  core: TestCore | null,
  hooks: { refreshSessions?: () => unknown; onDeleted?: (session: WL_IDbSession) => void } = {},
) {
  const scope = effectScope()
  let crud!: ReturnType<typeof useWeilaSessionCrud>

  scope.run(() => {
    crud = useWeilaSessionCrud({
      getCore: () => core,
      refreshSessions: hooks.refreshSessions,
      onDeleted: hooks.onDeleted,
    })
  })

  return { crud, scope }
}

describe('useWeilaSessionCrud', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('refuses to delete without a core', async () => {
    const { crud, scope } = mountCrud(null)

    const result = await crud.deleteSession(makeSession())

    expect(result).toBe(false)
    expect(crud.deletingSessionKey.value).toBe('')

    scope.stop()
  })

  it('deletes through the core, hands the session to onDeleted, then refreshes', async () => {
    const core = new TestCore()
    const session = makeSession()
    const deleted: WL_IDbSession[] = []
    let refreshCount = 0
    const { crud, scope } = mountCrud(core, {
      onDeleted: (deletedSession) => {
        deleted.push(deletedSession)
      },
      refreshSessions: () => {
        refreshCount += 1
      },
    })

    const result = await crud.deleteSession(session)

    expect(result).toBe(true)
    expect(core.deleteCalls).toEqual([['77', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE]])
    expect(deleted).toHaveLength(1)
    expect(deleted[0]).toBe(session)
    expect(refreshCount).toBe(1)
    expect(crud.deletingSessionKey.value).toBe('')

    scope.stop()
  })

  it('marks the deleting session key while the delete is in flight', async () => {
    const core = new TestCore()
    let release!: () => void
    core.deleteHandler = () =>
      new Promise<boolean>((resolve) => {
        release = () => resolve(true)
      })
    const { crud, scope } = mountCrud(core)

    const pending = crud.deleteSession(makeSession())

    expect(crud.deletingSessionKey.value).toBe('77-1')

    release()
    await pending

    expect(crud.deletingSessionKey.value).toBe('')

    scope.stop()
  })

  it('refuses a second delete while one is already in flight', async () => {
    const core = new TestCore()
    let release!: () => void
    core.deleteHandler = () =>
      new Promise<boolean>((resolve) => {
        release = () => resolve(true)
      })
    const { crud, scope } = mountCrud(core)

    const first = crud.deleteSession(makeSession())
    const second = await crud.deleteSession(makeSession('88'))

    expect(second).toBe(false)
    expect(core.deleteCalls).toHaveLength(1)

    release()
    expect(await first).toBe(true)
    expect(crud.deletingSessionKey.value).toBe('')

    scope.stop()
  })

  it('reports failure without running the success callbacks', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const core = new TestCore()
    core.deleteHandler = () => Promise.reject(new Error('backend refused'))
    let deletedCount = 0
    let refreshCount = 0
    const { crud, scope } = mountCrud(core, {
      onDeleted: () => {
        deletedCount += 1
      },
      refreshSessions: () => {
        refreshCount += 1
      },
    })

    const result = await crud.deleteSession(makeSession())

    expect(result).toBe(false)
    expect(deletedCount).toBe(0)
    expect(refreshCount).toBe(0)
    expect(crud.deletingSessionKey.value).toBe('')

    scope.stop()
  })

  it('runs onDeleted before the refresh starts and awaits the refresh', async () => {
    const core = new TestCore()
    const order: string[] = []
    let releaseRefresh!: () => void
    const { crud, scope } = mountCrud(core, {
      onDeleted: () => {
        order.push('deleted')
      },
      refreshSessions: () => {
        order.push('refresh')
        return new Promise<void>((resolve) => {
          releaseRefresh = resolve
        })
      },
    })

    let settled = false
    void crud.deleteSession(makeSession()).then(() => {
      settled = true
    })
    await Promise.resolve()

    expect(order).toEqual(['deleted', 'refresh'])
    expect(settled).toBe(false)

    releaseRefresh()
    await vi.waitFor(() => expect(settled).toBe(true))

    expect(crud.deletingSessionKey.value).toBe('')

    scope.stop()
  })

  it('succeeds without the optional hooks', async () => {
    const core = new TestCore()
    const { crud, scope } = mountCrud(core)

    const result = await crud.deleteSession(makeSession())

    expect(result).toBe(true)
    expect(core.deleteCalls).toHaveLength(1)
    expect(crud.deletingSessionKey.value).toBe('')

    scope.stop()
  })
})
