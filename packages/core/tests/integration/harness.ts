import type { Browser, Page } from '@playwright/test'
import { chromium } from '@playwright/test'
import { startServer } from '../server.ts'
import type { AccountCredentials, IntegrationEnv } from './env'
import type { AccountSummary, Capabilities, IntegrationSession } from './adapter'

function isEventPayload(value: unknown): value is WL_ExtEventPayload {
  return (
    typeof value === 'object' ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean' ||
    value === null
  )
}

export const CHROMIUM_CAPABILITIES: Capabilities = {
  crossAccount: true,
  realMic: true,
  audioSystem: false,
}

export { readIntegrationEnv, type AccountCredentials, type IntegrationEnv } from './env'

export interface SessionExtra {
  sessionName?: string
  sessionAvatar?: string
  memberCount?: number
}

interface SessionTarget {
  sessionId: string
  sessionType: number
  sessionName: string
}

interface StoredMessage {
  textData: string
  msgType: number
  status: number
  frameCount?: number
  audioUrl: string
  created: number
}

export interface CoreSessionOptions {
  launchArgs?: string[]
}

export class CoreSession implements IntegrationSession {
  private readonly eventListeners: Array<(eventId: number, eventData: unknown) => void>
  private readonly eventSnapshot: Array<{ eventId: number; text: string }>
  private sessionsSnapshot: SessionTarget[] = []

  readonly capabilities = CHROMIUM_CAPABILITIES

  loginSummary?: AccountSummary

  private constructor(
    private readonly server: { url: string; close: () => Promise<void> },
    private readonly browser: Browser,
    readonly page: Page,
    readonly env: IntegrationEnv,
    readonly credentials: AccountCredentials,
    eventSnapshot: Array<{ eventId: number; text: string }>,
    eventListeners: Array<(eventId: number, eventData: unknown) => void>,
  ) {
    this.eventSnapshot = eventSnapshot
    this.eventListeners = eventListeners
  }

  sessions(): SessionTarget[] {
    return this.sessionsSnapshot
  }

  async waitForSessions(timeout = 20_000): Promise<void> {
    await this.page.waitForFunction(
      () => window.weilaCore.weila_getSessions().length > 0,
      undefined,
      { timeout },
    )
    this.sessionsSnapshot = await this.page.evaluate(() =>
      window.weilaCore.weila_getSessions().map((session: any) => ({
        sessionId: String(session.sessionId),
        sessionType: Number(session.sessionType),
        sessionName: String(session.sessionName ?? ''),
      })),
    )
  }

  static async open(
    env: IntegrationEnv,
    credentials?: AccountCredentials,
    options: CoreSessionOptions = {},
  ): Promise<CoreSession> {
    const server = await startServer()
    const browser = await chromium.launch({ args: options.launchArgs })
    const page = await browser.newPage()
    const eventSnapshot: Array<{ eventId: number; text: string }> = []
    const eventListeners: Array<(eventId: number, eventData: unknown) => void> = []
    page.on('console', (message) => {
      if (process.env.WEILA_DEBUG_CONSOLE)
        console.log(
          `[page ${Date.now() % 100000} ${message.type()}] ${message.text().slice(0, 300)}`,
        )
    })
    await page.exposeFunction('__forwardWeilaEvent', (eventId: number, dataText: string) => {
      let eventData: WL_ExtEventPayload = null

      try {
        const parsed: unknown = JSON.parse(dataText)

        if (isEventPayload(parsed)) eventData = parsed
      } catch {
        eventData = null
      }

      eventSnapshot.push({ eventId, text: dataText.slice(0, 1000) })

      for (const listener of eventListeners) listener(eventId, eventData)
    })
    await page.goto(server.url)
    await page.waitForFunction(() => window['__ready'] === true)

    return new CoreSession(
      server,
      browser,
      page,
      env,
      credentials ?? {
        account: env.account,
        password: env.password,
        countryCode: env.countryCode,
      },
      eventSnapshot,
      eventListeners,
    )
  }

  async login(): Promise<AccountSummary> {
    console.log(
      '[harness] CoreSession.login() called, loginSummary was:',
      JSON.stringify(this.loginSummary),
      'page:',
      this.page.url().slice(0, 60),
      new Error('stack').stack?.split('\n').slice(2, 5).join(' | '),
    )

    const summary = await this.page.evaluate(
      async (env) => {
        const sdk = window['__sdk']
        sdk.setLogLevel('debug')
        window.weilaEvents = []
        const core = sdk.createWeilaCore()
        window.weilaCore = core
        core.weila_onEvent((eventId: number, eventData: any) => {
          let text = ''

          try {
            text = JSON.stringify(eventData)
          } catch {
            text = String(eventData)
          }

          window.weilaEvents.push({ eventId, text: text.slice(0, 400) })
        })

        await core.weila_init({ appId: env.appId, appKey: env.appKey, webSock: env.webSock })
        core.weila_onEvent((eventId, eventData) => {
          let text = ''

          try {
            text = JSON.stringify(eventData)
          } catch {
            text = 'null'
          }

          window.__forwardWeilaEvent(eventId, text)
        })

        const user = await core.weila_login(
          env.credentials.account,
          env.credentials.password,
          env.credentials.countryCode,
          { md5: env.md5 },
        )

        const token = await core.weila_get_token()

        return {
          userId: Number(user.userId),
          userName: String(user.userName ?? ''),
          tokenLength: String(token ?? '').length,
        }
      },
      { ...this.env, credentials: this.credentials },
    )

    this.loginSummary = summary

    return summary
  }

  async waitForReady(timeout = 30_000): Promise<void> {
    await this.page.waitForFunction(
      () =>
        window.weilaEvents.some(
          (event: { eventId: number; text: string }) =>
            event.eventId === 0 && event.text.includes('"state":2'),
        ),
      undefined,
      { timeout },
    )
  }

  async startSession(
    peerId: string,
    sessionType: number,
    extra?: SessionExtra,
  ): Promise<{ sessionId: string; sessionType: number }> {
    return this.page.evaluate(
      async (args) => {
        const session = await window.weilaCore.weila_startNewSession(
          args.peerId,
          args.sessionType,
          args.extra,
        )

        return {
          sessionId: String(session?.sessionId ?? ''),
          sessionType: Number(session?.sessionType ?? 0),
        }
      },
      { peerId, sessionType, extra },
    )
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
    return this.page.evaluate(
      (args) => {
        return window.weilaCore.weila_sendPosition(args.sessionId, args.sessionType, args.position)
      },
      { sessionId, sessionType, position },
    )
  }

  async getSessionFromDb(
    sessionId: string,
    sessionType: number,
  ): Promise<{ comboId: string; readMsgId: number; lastMsgId: number } | null> {
    return this.page.evaluate(
      async (args) => {
        const session = await window.weilaCore.weila_getSessionFromDb(
          args.sessionId,
          args.sessionType,
        )

        return session
          ? {
              comboId: String(session.combo_id_type ?? ''),
              readMsgId: Number(session.readMsgId ?? 0),
              lastMsgId: Number(session.lastMsgId ?? 0),
            }
          : null
      },
      { sessionId, sessionType },
    )
  }

  async getSessionSetting(
    sessionId: string,
    sessionType: number,
  ): Promise<{ mute: boolean; tts: boolean } | null> {
    return this.page.evaluate(
      async (args) => {
        const setting = await window.weilaCore.weila_getSessionSetting(
          args.sessionId,
          args.sessionType,
        )

        return setting ? { mute: Boolean(setting.mute), tts: Boolean(setting.tts) } : null
      },
      { sessionId, sessionType },
    )
  }

  async updateSessionSetting(
    sessionId: string,
    sessionType: number,
    params: { mute?: boolean; tts?: boolean },
  ): Promise<boolean> {
    return this.page.evaluate(
      (args) => {
        return window.weilaCore.weila_updateSessionSetting(
          args.sessionId,
          args.sessionType,
          args.params,
        )
      },
      { sessionId, sessionType, params },
    )
  }

  async setSessionMsgRead(sessionId: string, sessionType: number, msgId: number): Promise<boolean> {
    return this.page.evaluate(
      (args) => {
        return window.weilaCore.weila_setSessionMsgRead(
          args.sessionId,
          args.sessionType,
          args.msgId,
        )
      },
      { sessionId, sessionType, msgId },
    )
  }

  async setActiveSession(sessionId: string, sessionType: number): Promise<boolean> {
    return this.page.evaluate(
      (args) => {
        return window.weilaCore.weila_setActiveSession(args.sessionId, args.sessionType)
      },
      { sessionId, sessionType },
    )
  }

  async clearActiveSession(): Promise<void> {
    await this.page.evaluate(() => window.weilaCore.weila_clearActiveSession())
  }

  async sendText(sessionId: string, sessionType: number, text: string): Promise<boolean> {
    return this.page.evaluate(
      (args) => {
        return window.weilaCore.weila_sendTextMsg(args.sessionId, args.sessionType, args.text)
      },
      { sessionId, sessionType, text },
    )
  }

  async sendAudio(
    sessionId: string,
    sessionType: number,
    frameCount: number,
    bytes: number,
  ): Promise<boolean> {
    return this.page.evaluate(
      (args) => {
        return window.weilaCore.weila_sendAudioMsgByData(args.sessionId, args.sessionType, {
          data: new Uint8Array(args.bytes).fill(7),
          frameCount: args.frameCount,
        })
      },
      { sessionId, sessionType, frameCount, bytes },
    )
  }

  async latestMessages(
    sessionId: string,
    sessionType: number,
    count = 10,
  ): Promise<StoredMessage[]> {
    return this.page.evaluate(
      async (args) => {
        const list = await window.weilaCore.weila_getMsgDatas(
          args.sessionId,
          args.sessionType,
          0,
          args.count,
        )

        return list.map((message: any) => ({
          textData: String(message.textData ?? ''),
          msgType: Number(message.msgType),
          status: Number(message.status),
          frameCount:
            message.audioData?.frameCount === undefined
              ? undefined
              : Number(message.audioData.frameCount),
          audioUrl: String(message.audioData?.audioUrl ?? ''),
          created: Number(message.created ?? 0),
        }))
      },
      { sessionId, sessionType, count },
    )
  }

  async audioInit(): Promise<boolean> {
    return this.page.evaluate(() => window.weilaCore.weila_audioInit())
  }

  async sendPttByData(sessionId: string, sessionType: number, size = 400): Promise<boolean> {
    return this.page.evaluate(
      (args) =>
        window.weilaCore.weila_sendPTTByAudioData(
          args.sessionId,
          args.sessionType,
          new Uint8Array(args.size).fill(9),
        ),
      { sessionId, sessionType, size },
    )
  }

  async playSingle(msgData: Parameters<IntegrationSession['playSingle']>[0]): Promise<boolean> {
    return this.page.evaluate((data) => window.weilaCore.weila_playSingle(data), msgData)
  }

  onEvent(listener: (eventId: number, eventData: unknown) => void): void {
    this.eventListeners.push(listener)
  }

  async canCaptureAudio(): Promise<boolean> {
    return this.page.evaluate(async () => {
      try {
        const stream = await Promise.race([
          navigator.mediaDevices.getUserMedia({ audio: true }),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 5000)),
        ])

        for (const track of stream.getTracks()) track.stop()

        return true
      } catch {
        return false
      }
    })
  }

  async talk(
    holdMs: number,
    sessionId: string,
    sessionType: number,
  ): Promise<{ granted: boolean; released: boolean }> {
    return this.page.evaluate(
      async (args) => {
        const granted = await window.weilaCore.weila_requestTalk(args.sessionId, args.sessionType)

        await new Promise((resolve) => setTimeout(resolve, args.holdMs))

        const released = await window.weilaCore.weila_releaseTalk()

        return { granted, released }
      },
      { holdMs, sessionId, sessionType },
    )
  }

  events(): Array<{ eventId: number; text: string }> {
    return [...this.eventSnapshot]
  }

  async close(): Promise<void> {
    // SAFETY: no logout request here, because it would hit whatever session owns the account now; the browser close drops the socket instead.
    await this.browser.close()
    await this.server.close()
  }
}

export function pickSession(sessions: SessionTarget[], env: IntegrationEnv): SessionTarget {
  if (env.sessionId && env.sessionType !== undefined) {
    return (
      sessions.find(
        (session) => session.sessionId === env.sessionId && session.sessionType === env.sessionType,
      ) ?? { sessionId: env.sessionId, sessionType: env.sessionType, sessionName: '' }
    )
  }

  const first = sessions[0]

  if (!first) throw new Error('The account exposed no sessions after login')

  return first
}
