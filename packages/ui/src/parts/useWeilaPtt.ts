import { ref, toRaw } from 'vue'
import type { WeilaCore, WL_IDbSession } from '@vois/weila-sdk-core'

type PttCore = Pick<WeilaCore, 'weila_releaseTalk' | 'weila_requestTalk'>

export interface UseWeilaPttOptions {
  getCore: () => PttCore | null
  getSession: () => WL_IDbSession | null | undefined
  beforeStart?: () => boolean | Promise<boolean>
  onError?: (payload: { session: WL_IDbSession; error?: unknown }) => void
}

export function useWeilaPtt({ getCore, getSession, beforeStart, onError }: UseWeilaPttOptions) {
  const status = ref<'idle' | 'recording' | 'processing'>('idle')
  let pttStopping = false

  async function start(): Promise<void> {
    const core = getCore()
    const selected = getSession()
    if (!core || !selected) {
      console.warn('[Weila:UI:useWeilaPtt] No session selected')
      return
    }
    if (beforeStart && !(await beforeStart())) return

    const session = toRaw(selected)
    pttStopping = false
    status.value = 'processing'

    try {
      const success = await core.weila_requestTalk(session.sessionId, session.sessionType)

      status.value = success ? 'recording' : 'idle'
      if (!success && !pttStopping) {
        onError?.({ session })
      }
    } catch (err) {
      status.value = 'idle'
      onError?.({ session, error: err })
      console.error('[Weila:UI:useWeilaPtt] Failed to start PTT:', err)
    }
  }

  async function stop(): Promise<void> {
    const core = getCore()
    if (!core || status.value === 'idle') return

    pttStopping = true
    status.value = 'processing'

    try {
      await core.weila_releaseTalk()
    } catch (err) {
      console.error('[Weila:UI:useWeilaPtt] Failed to stop PTT:', err)
    } finally {
      status.value = 'idle'
      pttStopping = false
    }
  }

  function toggle(): Promise<void> {
    return status.value === 'idle' ? start() : stop()
  }

  return { status, start, stop, toggle }
}
