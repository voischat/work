import { vi } from 'vitest'
import { dbEnum } from '@vois/weila-sdk-runtime/database/db-enum'
import {
  WLAudioPlayerEvent,
  WLAudioRecorderEvent,
  WLPlayerType,
} from '@vois/weila-sdk-runtime/audio/audio-data'

interface WorkletRequest {
  event: WLAudioPlayerEvent | WLAudioRecorderEvent
  data?: { sampleRate?: number }
}

interface WorkletReply {
  playerType?: number
  event: WLAudioPlayerEvent | WLAudioRecorderEvent
  data: { playerType?: number; result: boolean; errorMsg?: string }
}

export interface WorkletNodeOptions {
  processorOptions?: { playerType?: number }
}

class FakeMessagePort {
  private listeners: Array<(event: { data: WorkletReply }) => void> = []
  private pending: WorkletReply[] = []
  private started = false
  public playerType = WLPlayerType.WL_PTT_SINGLE_PLAYER
  public isRecorder = false
  public mute = false

  public addEventListener(type: string, listener: (event: { data: WorkletReply }) => void): void {
    if (type === 'message') this.listeners.push(listener)
  }

  public start(): void {
    this.started = true

    for (const message of this.pending.splice(0)) this.deliver(message)
  }

  public sent: WorkletRequest[] = []

  public postMessage(message: WorkletRequest): void {
    this.sent.push(message)

    if (this.mute) return

    if (this.isRecorder) {
      if (message.event === WLAudioRecorderEvent.WL_WORKLET_NODE_OPEN_REQ) {
        this.enqueue({
          event: WLAudioRecorderEvent.WL_WORKLET_NODE_OPEN_RSP,
          data: { result: true },
        })
      } else if (message.event === WLAudioRecorderEvent.WL_WORKLET_NODE_START_REQ) {
        this.enqueue({
          event: WLAudioRecorderEvent.WL_WORKLET_NODE_START_RSP,
          data: { result: true },
        })
      } else if (message.event === WLAudioRecorderEvent.WL_WORKLET_NODE_STOP_REQ) {
        this.enqueue({
          event: WLAudioRecorderEvent.WL_WORKLET_NODE_STOP_RSP,
          data: { result: true },
        })
      } else if (message.event === WLAudioRecorderEvent.WL_WORKLET_NODE_CLOSE_REQ) {
        this.enqueue({
          event: WLAudioRecorderEvent.WL_WORKLET_NODE_CLOSE_RSP,
          data: { result: true },
        })
      }

      return
    }

    if (message.event === WLAudioPlayerEvent.WL_WORKLET_NODE_OPEN_REQ) {
      this.enqueue({
        playerType: this.playerType,
        event: WLAudioPlayerEvent.WL_WORKLET_NODE_OPEN_RSP,
        data: { playerType: this.playerType, result: true },
      })
    } else if (message.event === WLAudioPlayerEvent.WL_WORKLET_NODE_START_REQ) {
      this.enqueue({
        playerType: this.playerType,
        event: WLAudioPlayerEvent.WL_WORKLET_NODE_START_RSP,
        data: { playerType: this.playerType, result: true },
      })
    }
  }

  public injectReply(message: WorkletReply): void {
    this.deliver(message)
  }

  private enqueue(message: WorkletReply): void {
    if (this.started) this.deliver(message)
    else this.pending.push(message)
  }

  private deliver(message: WorkletReply): void {
    queueMicrotask(() => {
      for (const listener of this.listeners) listener({ data: message })
    })
  }
}

export class FakeAudioWorkletNode {
  static instances: FakeAudioWorkletNode[] = []

  public port = new FakeMessagePort()
  public disconnect = vi.fn((): void => {})
  public connect = vi.fn((): void => {})

  constructor(_context: BaseAudioContext, name: string, options?: WorkletNodeOptions) {
    this.port.playerType = dbEnum<WLPlayerType>(options?.processorOptions?.playerType ?? 0)
    this.port.isRecorder = name === 'weila_recorder_processor'
    FakeAudioWorkletNode.instances.push(this)
  }
}

export class FakeAudioContext {
  static instances: FakeAudioContext[] = []

  public state = 'running'
  public sampleRate = 16000
  public destination = {}
  public audioWorklet = { addModule: vi.fn(async () => {}) }
  public resume = vi.fn(async () => {
    this.state = 'running'
  })
  public close = vi.fn(async () => {})
  public createMediaStreamSource = vi.fn(
    () =>
      ({
        connect: vi.fn((): void => {}),
        disconnect: vi.fn((): void => {}),
      }) satisfies { connect: () => void; disconnect: () => void },
  )
  public createBuffer = vi.fn(() => ({}))
  public createBufferSource = vi.fn(
    () =>
      ({
        buffer: null,
        loop: false,
        connect: vi.fn((): void => {}),
        disconnect: vi.fn((): void => {}),
        start: vi.fn((): void => {}),
        stop: vi.fn((): void => {}),
      }) satisfies {
        buffer: null
        loop: boolean
        connect: () => void
        disconnect: () => void
        start: () => void
        stop: () => void
      },
  )

  constructor() {
    FakeAudioContext.instances.push(this)
  }
}

export interface FakeMediaStream {
  getTracks(): Array<Pick<MediaStreamTrack, 'stop'>>
}

export function fakeStream(stop: () => void): FakeMediaStream {
  const track: Pick<MediaStreamTrack, 'stop'> = { stop }

  return { getTracks: () => [track] }
}

export interface AudioGlobals {
  getUserMedia: (constraints: { audio: boolean }) => Promise<FakeMediaStream>
}

export function stubAudioGlobals(getUserMedia?: AudioGlobals['getUserMedia']) {
  const resolveUserMedia = getUserMedia ?? (async () => fakeStream(() => {}))

  vi.stubGlobal('AudioContext', FakeAudioContext)
  vi.stubGlobal('AudioWorkletNode', FakeAudioWorkletNode)
  vi.stubGlobal('navigator', {
    userAgent: 'test',
    mediaDevices: { getUserMedia: resolveUserMedia },
  })

  return { getUserMedia: resolveUserMedia }
}

export function stubRingDocument(): void {
  vi.stubGlobal('document', {
    createElement: (tag: string) => {
      if (tag !== 'audio') throw new Error(`unexpected ring element tag:${tag}`)

      return {
        id: 'ring',
        preload: 'auto',
        pause: () => {},
        play: async () => true,
      }
    },
  })
}
