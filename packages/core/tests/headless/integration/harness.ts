import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DATA_PREPARE_EVENT } from '../../integration/constants'
import { createWeilaCore } from 'main/core'
import { WL_ConfigID, setConfigData } from 'main/config'
import { WL_IDbMsgDataType } from 'db/db-data'
import type { WL_InitOptions, WeilaCore } from 'main/core'
import type { AccountCredentials, IntegrationEnv } from '../../integration/env'
import type { IntegrationSession } from '../../integration/adapter'
import { PeerCore } from './peer'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..')

const INDIVIDUAL_SESSION_TYPE = 17

export interface SessionTarget {
  sessionId: string
  sessionType: number
  sessionName: string
}

export interface StoredMessage {
  textData: string
  msgType: WL_IDbMsgDataType
  status: number
  frameCount?: number
  audioUrl: string
  created: number
}

function dataUrl(file: string, mime: string): string {
  return `data:${mime};base64,${readFileSync(join(ROOT, 'src/assets', file)).toString('base64')}`
}

function setupInlineResources(): void {
  setConfigData([
    {
      id: WL_ConfigID.WL_RES_RING_START_PLAY_ID,
      url: dataUrl('start_player.wav', 'audio/wav'),
      version: 1,
    },
    {
      id: WL_ConfigID.WL_RES_RING_STOP_PLAY_ID,
      url: dataUrl('stop_player.wav', 'audio/wav'),
      version: 1,
    },
    {
      id: WL_ConfigID.WL_RES_RING_START_RECORD_ID,
      url: dataUrl('start_record.wav', 'audio/wav'),
      version: 1,
    },
    {
      id: WL_ConfigID.WL_RES_RING_STOP_RECORD_ID,
      url: dataUrl('stop_record.wav', 'audio/wav'),
      version: 1,
    },
    {
      id: WL_ConfigID.WL_RES_DATA_OPUS_WASM_ID,
      url: dataUrl('opuslibs.wasm', 'application/wasm'),
      version: 1,
    },
  ])
}

async function waitFor(
  probe: () => boolean | Promise<boolean>,
  {
    timeoutMs = 20_000,
    intervalMs = 500,
    what,
  }: { timeoutMs?: number; intervalMs?: number; what: string },
): Promise<void> {
  const deadline = Date.now() + timeoutMs

  while (Date.now() < deadline) {
    if (await probe()) return

    await new Promise((resolve) => setTimeout(resolve, intervalMs))
  }

  throw new Error(`timed out after ${timeoutMs}ms waiting for ${what}`)
}

export interface WlEventRecord {
  eventId: number
  text: string
}

export class NodeCoreSession implements IntegrationSession {
  static readonly capabilities = { crossAccount: true, realMic: false, audioSystem: true } as const

  readonly capabilities = NodeCoreSession.capabilities

  loginSummary?: { userId: number; userName: string; tokenLength: number }

  private constructor(
    readonly core: WeilaCore,
    readonly env: IntegrationEnv,
    readonly credentials: AccountCredentials,
    private readonly capturedEvents: WlEventRecord[],
  ) {}

  static open(env: IntegrationEnv, credentials?: AccountCredentials): NodeCoreSession {
    const capturedEvents: WlEventRecord[] = []
    const core = createWeilaCore()

    core.weila_onEvent((eventId, eventData) => {
      let text = ''

      try {
        text = JSON.stringify(eventData)
      } catch {
        text = '<unserializable>'
      }

      capturedEvents.push({ eventId, text: text.slice(0, 1000) })

      if (capturedEvents.length > 1000) capturedEvents.splice(0, capturedEvents.length - 1000)
    })

    return new NodeCoreSession(
      core,
      env,
      credentials ?? { account: env.account, password: env.password, countryCode: env.countryCode },
      capturedEvents,
    )
  }

  async login(): Promise<{ userId: number; userName: string; tokenLength: number }> {
    setupInlineResources()

    const initOptions: WL_InitOptions = {
      appId: this.env.appId,
      appKey: this.env.appKey,
      webSock: this.env.webSock,
    }

    await this.core.weila_init(initOptions)

    const user = await this.core.weila_login(
      this.credentials.account,
      this.credentials.password,
      this.credentials.countryCode,
      { md5: this.env.md5 },
    )

    const token = await this.core.weila_get_token()

    this.loginSummary = { userId: user.userId, userName: user.nick, tokenLength: token.length }

    return this.loginSummary
  }

  async waitForReady(timeoutMs = 30_000): Promise<void> {
    await waitFor(
      () =>
        this.capturedEvents.some(
          (event) => event.eventId === DATA_PREPARE_EVENT && event.text.includes('"state":2'),
        ),
      { timeoutMs, what: 'the data-prepare success event' },
    )
  }

  async waitForSessions(timeoutMs = 20_000): Promise<void> {
    await waitFor(() => this.core.weila_getSessions().length > 0, {
      timeoutMs,
      what: 'the account sessions to sync',
    })
  }

  sessions(): SessionTarget[] {
    return this.core.weila_getSessions().map((session) => ({
      sessionId: session.sessionId,
      sessionType: session.sessionType,
      sessionName: session.sessionName ?? '',
    }))
  }

  async startSession(
    peerId: string,
    sessionType: number,
    extra?: { sessionName?: string; sessionAvatar?: string; memberCount?: number },
  ): Promise<SessionTarget> {
    const session = await this.core.weila_startNewSession(peerId, sessionType, extra)

    return {
      sessionId: session?.sessionId ?? '',
      sessionType: session?.sessionType ?? 0,
      sessionName: session?.sessionName ?? '',
    }
  }

  async sendText(sessionId: string, sessionType: number, text: string): Promise<boolean> {
    return this.core.weila_sendTextMsg(sessionId, sessionType, text)
  }

  async sendAudio(
    sessionId: string,
    sessionType: number,
    frameCount: number,
    bytes: number,
  ): Promise<boolean> {
    return this.core.weila_sendAudioMsgByData(sessionId, sessionType, {
      data: new Uint8Array(bytes).fill(7),
      frameCount,
    })
  }

  async sendPttByData(sessionId: string, sessionType: number, size = 400): Promise<boolean> {
    return this.core.weila_sendPTTByAudioData(sessionId, sessionType, new Uint8Array(size).fill(9))
  }

  async sendPosition(
    sessionId: string,
    sessionType: number,
    position: {
      locationType: string
      latitude: number
      longitude: number
      name: string
      address: string
    },
  ): Promise<boolean> {
    return this.core.weila_sendPosition(sessionId, sessionType, position)
  }

  async latestMessages(
    sessionId: string,
    sessionType: number,
    count = 10,
  ): Promise<StoredMessage[]> {
    const messages = await this.core.weila_getMsgDatas(sessionId, sessionType, 0, count)

    return messages.map((message) => {
      const row: StoredMessage = {
        textData: '',
        msgType: message.msgType,
        status: message.status,
        audioUrl: '',
        created: message.created,
      }

      if ('textData' in message) row.textData = message.textData ?? ''

      if ('audioData' in message) {
        row.frameCount =
          message.audioData?.frameCount === undefined ? undefined : message.audioData.frameCount
        row.audioUrl = message.audioData?.audioUrl ?? ''
      }

      return row
    })
  }

  async getSessionFromDb(
    sessionId: string,
    sessionType: number,
  ): Promise<{ lastMsgId: number; readMsgId: number } | null> {
    const session = await this.core.weila_getSessionFromDb(sessionId, sessionType)

    return session ? { lastMsgId: session.lastMsgId ?? 0, readMsgId: session.readMsgId ?? 0 } : null
  }

  async getSessionSetting(
    sessionId: string,
    sessionType: number,
  ): Promise<{ mute: boolean; tts: boolean } | null> {
    const setting = await this.core.weila_getSessionSetting(sessionId, sessionType)

    return setting ? { mute: setting.mute, tts: setting.tts } : null
  }

  async updateSessionSetting(
    sessionId: string,
    sessionType: number,
    params: { mute?: boolean; tts?: boolean },
  ): Promise<boolean> {
    return this.core.weila_updateSessionSetting(sessionId, sessionType, params)
  }

  async setSessionMsgRead(sessionId: string, sessionType: number, msgId: number): Promise<boolean> {
    return this.core.weila_setSessionMsgRead(sessionId, sessionType, msgId)
  }

  async setActiveSession(sessionId: string, sessionType: number): Promise<boolean> {
    return this.core.weila_setActiveSession(sessionId, sessionType)
  }

  clearActiveSession(): void {
    this.core.weila_clearActiveSession()
  }

  async audioInit(): Promise<boolean> {
    return this.core.weila_audioInit()
  }

  async talk(
    holdMs: number,
    sessionId: string,
    sessionType: number,
  ): Promise<{ granted: boolean; released: boolean }> {
    const granted = await this.core.weila_requestTalk(sessionId, sessionType)

    await new Promise((resolve) => setTimeout(resolve, holdMs))

    const released = await this.core.weila_releaseTalk()

    return { granted, released }
  }

  events(): WlEventRecord[] {
    return [...this.capturedEvents]
  }

  onEvent(listener: Parameters<IntegrationSession['onEvent']>[0]): void {
    this.core.weila_onEvent(listener)
  }

  playSingle(msgData: Parameters<WeilaCore['weila_playSingle']>[0]): Promise<boolean> {
    return this.core.weila_playSingle(msgData)
  }

  async canCaptureAudio(): Promise<boolean> {
    return false
  }

  async close(): Promise<void> {
    await this.core.weila_logout().catch(() => {})
  }
}

async function openPeer(env: IntegrationEnv): Promise<PeerCore> {
  if (!env.peer) throw new Error('the integration env carries no peer credentials')

  return PeerCore.open(env, env.peer)
}

async function hasSessionWithPeer(session: NodeCoreSession, peerId: string): Promise<boolean> {
  return session
    .sessions()
    .some((target) => target.sessionId === peerId && target.sessionType === INDIVIDUAL_SESSION_TYPE)
}

export async function ensureSession(
  session: NodeCoreSession,
  env: IntegrationEnv,
): Promise<SessionTarget> {
  const peer = await openPeer(env)
  const peerId = String(peer.userId)

  try {
    if (!(await hasSessionWithPeer(session, peerId))) {
      await session.startSession(peerId, INDIVIDUAL_SESSION_TYPE, {
        sessionName: 'sdk-headless',
        sessionAvatar: '',
        memberCount: 2,
      })

      await session.sendAudio(peerId, INDIVIDUAL_SESSION_TYPE, 4, 160)
    }

    await session.waitForSessions()

    await peer.sendAudio(session.loginSummary!.userId.toString(), INDIVIDUAL_SESSION_TYPE)

    const peerSession = session
      .sessions()
      .find(
        (target) => target.sessionId === peerId && target.sessionType === INDIVIDUAL_SESSION_TYPE,
      )

    if (!peerSession) throw new Error('the peer session did not appear after bootstrap')

    return peerSession
  } finally {
    await peer.close()
  }
}
