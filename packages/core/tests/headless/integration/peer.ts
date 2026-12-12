import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Worker } from 'node:worker_threads'
import { WL_ExtEventID } from '@vois/weila-sdk-runtime/main/external-data'
import { WL_IDbMsgDataType } from '@vois/weila-sdk-runtime/database/db-data'
import type { AccountCredentials, IntegrationEnv } from '../../integration/env'

const WORKER_FILE = join(dirname(fileURLToPath(import.meta.url)), 'peer.worker.ts')

interface PeerMessageRow {
  msgType: WL_IDbMsgDataType
  status: number
  frameCount?: number
  audioUrl: string
  created: number
  textData?: string
}

interface PeerReply {
  id: number
  ok: boolean
  payload?:
    | PeerLoginPayload
    | PeerWaitPayload
    | { sent: boolean }
    | PeerEventsPayload
    | { stopped: boolean }
  error?: string
}

type PeerPayload = NonNullable<PeerReply['payload']>

interface PendingCall {
  resolve: (value: PeerPayload | undefined) => void
  reject: (reason: Error) => void
  timer: ReturnType<typeof setTimeout>
}

function isPeerReply(value: unknown): value is PeerReply {
  return typeof value === 'object' && value !== null && 'id' in value && 'ok' in value
}

interface PeerCallPayload {
  env?: IntegrationEnv
  credentials?: AccountCredentials
  senderId?: string
  sessionType?: number
  text?: string
  msgType?: WL_IDbMsgDataType
  sinceCreated?: number
  timeoutMs?: number
  targetSessionId?: string
}

interface PeerLoginPayload {
  userId: number
  nick: string
}

interface PeerWaitPayload {
  message: PeerMessageRow | null
}

interface PeerEventsPayload {
  events: Array<{ eventId: WL_ExtEventID; text: string }>
}

export class PeerCore {
  private nextId = 1
  private pending = new Map<number, PendingCall>()
  private stopped = false
  private loginPayload: PeerLoginPayload | null = null

  private constructor(private readonly worker: Worker) {
    worker.on('message', (value: unknown) => {
      if (!isPeerReply(value)) return

      const call = this.pending.get(value.id)

      if (!call) return

      this.pending.delete(value.id)
      clearTimeout(call.timer)

      if (value.ok) call.resolve(value.payload)
      else call.reject(new Error(value.error ?? 'peer command failed'))
    })

    worker.on('error', (error: Error) => {
      for (const call of this.pending.values()) {
        clearTimeout(call.timer)
        call.reject(error)
      }

      this.pending.clear()
    })
  }

  static async open(env: IntegrationEnv, credentials: AccountCredentials): Promise<PeerCore> {
    const worker = new Worker(WORKER_FILE)
    const peer = new PeerCore(worker)

    peer.loginPayload = await peer.call<PeerLoginPayload>('login', { env, credentials }, 30_000)

    return peer
  }

  get userId(): number {
    if (!this.loginPayload) throw new Error('peer has not logged in')

    return this.loginPayload.userId
  }

  private call<T extends PeerPayload>(
    type: string,
    payload: PeerCallPayload,
    timeoutMs: number,
  ): Promise<T> {
    const id = this.nextId++

    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`peer command ${type} timed out after ${timeoutMs}ms`))
      }, timeoutMs)

      this.pending.set(id, {
        // SAFETY: the peer answers each id with exactly the payload type the caller picked for T.
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion
        resolve: (value) => resolve(value as T),
        reject,
        timer,
      })
      this.worker.postMessage({ id, type, ...payload })
    })
  }

  async waitForMessage(options: {
    senderId: string
    sessionType: number
    text?: string
    msgType?: WL_IDbMsgDataType
    sinceCreated?: number
    timeoutMs?: number
  }): Promise<PeerMessageRow | null> {
    const timeoutMs = options.timeoutMs ?? 20_000

    const payload = await this.call<PeerWaitPayload>(
      'waitMessage',
      { ...options, timeoutMs },
      timeoutMs + 5_000,
    )

    return payload.message
  }

  async sendAudio(targetSessionId: string, sessionType: number): Promise<boolean> {
    const payload = await this.call<{ sent: boolean }>(
      'sendAudio',
      { targetSessionId, sessionType },
      30_000,
    )

    return payload.sent
  }

  async events(): Promise<Array<{ eventId: WL_ExtEventID; text: string }>> {
    const payload = await this.call<PeerEventsPayload>('events', {}, 10_000)

    return payload.events
  }

  async close(): Promise<void> {
    if (this.stopped) return

    this.stopped = true

    await this.call<{ stopped: boolean }>('stop', {}, 10_000).catch(() => {})
    await this.worker.terminate()

    for (const call of this.pending.values()) {
      clearTimeout(call.timer)
      call.reject(new Error('peer terminated'))
    }

    this.pending.clear()
  }
}
