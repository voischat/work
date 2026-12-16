import { onScopeDispose, watch } from 'vue'
import type { WeilaCore, WL_IDbSession } from '@vois/weila-sdk-core'

export interface UseWeilaActiveSessionOptions {
  getCore: () => Pick<WeilaCore, 'weila_setActiveSession' | 'weila_clearActiveSession'> | null
  getSession: () => Pick<WL_IDbSession, 'sessionId' | 'sessionType'> | null | undefined
  invalid: () => boolean
}

export function useWeilaActiveSession({
  getCore,
  getSession,
  invalid,
}: UseWeilaActiveSessionOptions): void {
  watch(
    [getCore, () => getSession()?.sessionId, () => getSession()?.sessionType, invalid],
    ([core]) => {
      const session = getSession()
      if (!core) return

      if (!session || invalid()) {
        core.weila_clearActiveSession()
        return
      }

      core.weila_setActiveSession(session.sessionId, session.sessionType).catch((error) => {
        console.error('[Weila:UI:useWeilaActiveSession] failed to set active session:', error)
      })
    },
    { immediate: true },
  )

  onScopeDispose(() => {
    getCore()?.weila_clearActiveSession()
  })
}
