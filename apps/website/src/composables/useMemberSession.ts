import type { Member } from '~/types/api'
import { storeToRefs } from 'pinia'
import { shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { useSelfInfoStore } from '~/stores/selfInfo'
import { useWeilaStore } from '~/stores/weila'

export function useMemberSession() {
  const router = useRouter()
  const selfInfoStore = useSelfInfoStore()
  const weilaStore = useWeilaStore()
  const { core: weilaCore, userInfo } = storeToRefs(weilaStore)
  const startingSessionUserId = shallowRef<number>()

  async function initSdk() {
    if (weilaCore.value && userInfo.value)
      return weilaCore.value

    const loggedIn = await weilaStore.autoLogin()
    return loggedIn ? weilaCore.value : null
  }

  async function startSession(member: Member) {
    if (selfInfoStore.isCurrentUser(member.user_id))
      return

    if (!member.user_id) {
      toast.error('成员缺少用户 ID')
      return
    }

    startingSessionUserId.value = member.user_id

    try {
      const core = weilaCore.value ?? await initSdk()

      if (!core) {
        toast.error('SDK 初始化失败，请重新登录后再试')
        return
      }

      const { WL_IDbSessionType } = await import('@vois/weila-sdk-core')
      const session = await core.weila_startNewSession(
        String(member.user_id),
        WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE,
        {
          sessionName: member.name,
          sessionAvatar: member.avatar,
        },
      )

      await router.push({
        path: '/workbench/message',
        query: {
          sessionId: session.sessionId,
          sessionType: String(WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE),
          sessionName: member.name,
          sessionAvatar: member.avatar || undefined,
        },
      })
    }
    catch (err) {
      console.error('[Member] Failed to start session:', err)
      toast.error('发送消息失败')
    }
    finally {
      startingSessionUserId.value = undefined
    }
  }

  return {
    startingSessionUserId,
    startSession,
  }
}
