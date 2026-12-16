import { ref } from 'vue'
import type { WeilaCore, WL_IDbSession } from '@vois/weila-sdk-core'

export interface UseWeilaSessionCrudOptions {
  getCore: () => Pick<WeilaCore, 'weila_deleteSession'> | null
  refreshSessions?: () => unknown
  onDeleted?: (session: WL_IDbSession) => void
}

export function useWeilaSessionCrud({
  getCore,
  refreshSessions,
  onDeleted,
}: UseWeilaSessionCrudOptions) {
  const deletingSessionKey = ref('')

  async function deleteSession(session: WL_IDbSession): Promise<boolean> {
    const core = getCore()
    if (!core || deletingSessionKey.value) return false

    deletingSessionKey.value = `${session.sessionId}-${session.sessionType}`

    try {
      await core.weila_deleteSession(session.sessionId, session.sessionType)
      onDeleted?.(session)
      await refreshSessions?.()
      return true
    } catch (error) {
      console.error('[Weila:UI:useWeilaSessionCrud] failed to delete session:', error)
      return false
    } finally {
      deletingSessionKey.value = ''
    }
  }

  return { deletingSessionKey, deleteSession }
}
