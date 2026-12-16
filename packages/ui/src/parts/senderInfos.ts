import type { WL_IDbSession, WL_IDbUserInfo } from '@vois/weila-sdk-core'
import { isIndividualSessionType } from '@vois/weila-sdk-core'

export interface ResolveMessageSenderInfosInput {
  senderInfos: ReadonlyMap<number, WL_IDbUserInfo>
  loginUser: WL_IDbUserInfo | null | undefined
  session:
    | Pick<WL_IDbSession, 'sessionId' | 'sessionType' | 'sessionName' | 'sessionAvatar'>
    | null
    | undefined
}

export function resolveMessageSenderInfos({
  senderInfos,
  loginUser,
  session,
}: ResolveMessageSenderInfosInput): Map<number, WL_IDbUserInfo> {
  const merged = new Map(senderInfos)

  if (loginUser?.userId && !merged.has(loginUser.userId)) {
    merged.set(loginUser.userId, loginUser)
  }

  if (!session) {
    return merged
  }

  if (isIndividualSessionType(session.sessionType)) {
    const sessionUserId = Number(session.sessionId)
    if (!Number.isFinite(sessionUserId) || merged.has(sessionUserId)) {
      return merged
    }

    merged.set(sessionUserId, {
      userId: sessionUserId,
      weilaNum: session.sessionId,
      sex: 0,
      nick: session.sessionName || session.sessionId,
      pinyinName: '',
      avatar: session.sessionAvatar || '',
      status: 0,
      userType: 0,
      created: 0,
    })
  }

  return merged
}
