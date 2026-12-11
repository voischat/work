export type ScenarioCapability = 'crossAccount' | 'realMic' | 'audioSystem'

export interface Capabilities {
  crossAccount: boolean
  realMic: boolean
  audioSystem: boolean
}

export const CAPABILITY_SKIP_REASONS: Record<ScenarioCapability, string> = {
  crossAccount:
    'the server kicks a second login of the same client type; two live web sessions cannot coexist, so cross-account scenarios run in the headless tier (the peer worker is a different client)',
  realMic:
    'real microphone capture needs a dedicated solo browser login with fake-device flags, which would kick every other tier session; record it manually',
  audioSystem:
    'an initializable audio system (real or faked); the plain Chromium worker has neither a microphone nor the headless audio fakes',
}

export interface SessionTarget {
  sessionId: string
  sessionType: number
  sessionName: string
}

export interface StoredMessage {
  textData: string
  msgType: number
  status: number
  frameCount?: number
  audioUrl: string
  created: number
}

export interface AccountSummary {
  userId: number
  userName: string
  tokenLength: number
}

export interface IntegrationSession {
  capabilities: Capabilities
  loginSummary?: AccountSummary
  login(): Promise<AccountSummary>
  waitForReady(timeoutMs?: number): Promise<void>
  waitForSessions(timeoutMs?: number): Promise<void>
  sessions(): SessionTarget[]
  startSession(
    peerId: string,
    sessionType: number,
    extra?: { sessionName?: string; sessionAvatar?: string; memberCount?: number },
  ): Promise<SessionTarget>
  sendText(sessionId: string, sessionType: number, text: string): Promise<boolean>
  sendAudio(
    sessionId: string,
    sessionType: number,
    frameCount: number,
    bytes: number,
  ): Promise<boolean>
  sendPttByData(sessionId: string, sessionType: number, size?: number): Promise<boolean>
  sendPosition(
    sessionId: string,
    sessionType: number,
    position: {
      locationType: string
      latitude: number
      longitude: number
      name: string
      address: string
    },
  ): Promise<boolean>
  latestMessages(sessionId: string, sessionType: number, count?: number): Promise<StoredMessage[]>
  getSessionFromDb(
    sessionId: string,
    sessionType: number,
  ): Promise<{ lastMsgId: number; readMsgId: number } | null>
  getSessionSetting(
    sessionId: string,
    sessionType: number,
  ): Promise<{ mute: boolean; tts: boolean } | null>
  updateSessionSetting(
    sessionId: string,
    sessionType: number,
    params: { mute?: boolean; tts?: boolean },
  ): Promise<boolean>
  setSessionMsgRead(sessionId: string, sessionType: number, msgId: number): Promise<boolean>
  setActiveSession(sessionId: string, sessionType: number): Promise<boolean>
  clearActiveSession(): void
  playSingle(msgData: {
    combo_id: string
    senderId: number
    sessionId: string
    sessionType: number
    msgId: number
    msgType: number
    created: number
    autoReply: number
    status: number
    audioData: { audioUrl: string; frameCount: number }
  }): Promise<boolean>
  canCaptureAudio(): Promise<boolean>
  audioInit(): Promise<boolean>
  talk(
    holdMs: number,
    sessionId: string,
    sessionType: number,
  ): Promise<{ granted: boolean; released: boolean }>
  events(): Array<{ eventId: number; text: string }>
  onEvent(listener: (eventId: number, eventData: unknown) => void): void
  close(): Promise<void>
}

export async function waitFor(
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
