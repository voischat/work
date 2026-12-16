import type { WeilaCore, WL_IDbLocationShared, WL_IDbSession } from '@vois/weila-sdk-core'

export interface UseWeilaChatSendOptions {
  getCore: () => Pick<
    WeilaCore,
    | 'weila_sendTextMsg'
    | 'weila_sendPosition'
    | 'weila_sendImage'
    | 'weila_sendFile'
    | 'weila_sendVideo'
  > | null
  getSession: () => WL_IDbSession | null | undefined
  beforeSend?: (session: WL_IDbSession) => boolean | Promise<boolean>
  onBlocked?: () => void
  onSent?: () => void
}

type ChatSendCore = NonNullable<ReturnType<UseWeilaChatSendOptions['getCore']>>

function normalizeLocation(location: WL_IDbLocationShared): WL_IDbLocationShared {
  const mapUrl = location.mapUrl?.trim()
  const hasImageMapUrl =
    !!mapUrl &&
    (/\.(?:apng|avif|gif|jpe?g|png|webp)(?:[?#].*)?$/i.test(mapUrl) ||
      /^https:\/\/restapi\.amap\.com\/v3\/staticmap(?:\?|$)/i.test(mapUrl) ||
      /^https:\/\/maps\.googleapis\.com\/maps\/api\/staticmap(?:\?|$)/i.test(mapUrl))

  return {
    ...location,
    locationType: location.locationType || 'gcj02',
    name: location.name || location.title || '',
    address: location.address || '',
    mapUrl: hasImageMapUrl ? mapUrl : '',
  }
}

export function useWeilaChatSend({
  getCore,
  getSession,
  beforeSend,
  onBlocked,
  onSent,
}: UseWeilaChatSendOptions) {
  async function allowSend(session: WL_IDbSession): Promise<boolean> {
    if (!beforeSend) return true
    const allowed = await beforeSend(session)
    if (!allowed) onBlocked?.()
    return allowed
  }

  async function checkSendAllowed(): Promise<boolean> {
    const session = getSession()
    if (!session) return true
    return allowSend(session)
  }

  async function sendText(text: string): Promise<'sent' | 'blocked' | 'failed'> {
    const core = getCore()
    const session = getSession()
    if (!core || !session) return 'failed'
    if (!(await allowSend(session))) return 'blocked'

    try {
      await core.weila_sendTextMsg(session.sessionId, session.sessionType, text)
      onSent?.()
      return 'sent'
    } catch (error) {
      console.error('[Weila:UI:useWeilaChatSend] failed to send text:', error)
      return 'failed'
    }
  }

  async function sendLocation(location: WL_IDbLocationShared): Promise<boolean> {
    const core = getCore()
    const session = getSession()
    if (!core || !session) return false
    if (!(await allowSend(session))) return false

    try {
      const result = await core.weila_sendPosition(
        session.sessionId,
        session.sessionType,
        normalizeLocation(location),
      )
      onSent?.()
      return result
    } catch (error) {
      console.error('[Weila:UI:useWeilaChatSend] failed to send location:', error)
      return false
    }
  }

  async function sendMedia(
    send: (core: ChatSendCore, session: WL_IDbSession) => Promise<boolean>,
    failedAction: string,
  ): Promise<void> {
    const core = getCore()
    const session = getSession()
    if (!core || !session) return
    if (!(await allowSend(session))) return

    try {
      await send(core, session)
      onSent?.()
    } catch (error) {
      console.error(`[Weila:UI:useWeilaChatSend] failed to send ${failedAction}:`, error)
    }
  }

  function sendImage(file: File): Promise<void> {
    return sendMedia(
      (core, session) =>
        core.weila_sendImage(session.sessionId, session.sessionType, file.name, file),
      'image',
    )
  }

  function sendFile(file: File): Promise<void> {
    return sendMedia(
      (core, session) =>
        core.weila_sendFile(session.sessionId, session.sessionType, file.name, file),
      'file',
    )
  }

  function sendVideo(file: File): Promise<void> {
    return sendMedia(
      (core, session) =>
        core.weila_sendVideo(session.sessionId, session.sessionType, file.name, file),
      'video',
    )
  }

  return { checkSendAllowed, sendText, sendLocation, sendImage, sendFile, sendVideo }
}
