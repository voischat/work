import {
  WL_NetworkEvent,
  WL_NetworkEventID,
  WL_NetworkState,
  WL_PbMsgData,
} from 'main/internal-data'
import WeilaMsgHeader from 'proto/pb-msg-header'
import { getWebsocketAddr } from 'main/utils'

interface WL_WorkerScope {
  addEventListener(type: 'message', listener: (event: MessageEvent) => void): void
  postMessage(message: WL_NetworkEvent, options?: StructuredSerializeOptions): void
}

function getWorkerScope(): WL_WorkerScope | undefined {
  if (typeof self === 'undefined') {
    return undefined
  }

  return {
    addEventListener: (type, listener) => self.addEventListener(type, listener),
    postMessage: (message, options) => self.postMessage(message, options),
  }
}

function isWebsockAddr(value: unknown): value is string {
  return typeof value === 'string'
}

class Network {
  private readonly ctx?: WL_WorkerScope
  private readonly mainSide = new EventTarget()
  private readonly maxRecvBufSize = 1024 * 1024
  private socket?: WebSocket
  private recvBuffer: Uint8Array
  private currentRecv: number
  private isConnected: boolean
  private sendingPbMsgList: Uint8Array<ArrayBuffer>[]
  private webSockAddr?: string

  constructor(ctx?: WL_WorkerScope) {
    this.ctx = ctx ?? getWorkerScope()
    this.recvBuffer = new Uint8Array(this.maxRecvBufSize)
    this.currentRecv = 0
    this.isConnected = false
    this.sendingPbMsgList = []
  }

  public start() {
    if (!this.ctx) {
      return
    }

    this.ctx.addEventListener('message', this.onMessage.bind(this))
  }

  public addEventListener(
    type: 'message',
    listener: (event: MessageEvent<WL_NetworkEvent>) => void,
  ): void {
    // SAFETY: the inline facade only ever dispatches WL_NetworkEvent payloads on this target.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    this.mainSide.addEventListener(type, listener as EventListener)
  }

  public postMessage(message: WL_NetworkEvent, _options?: StructuredSerializeOptions): void {
    this.onMessage(new MessageEvent('message', { data: message }))
  }

  private postToMain(netEvent: WL_NetworkEvent): void {
    if (this.ctx) {
      this.ctx.postMessage(netEvent, { transfer: [] })

      return
    }

    this.mainSide.dispatchEvent(new MessageEvent('message', { data: netEvent }))
  }

  private onSocketOpen(_event: Event): void {
    if (this.socket) {
      let eventData: WL_NetworkState | undefined

      if (this.socket.readyState === WebSocket.CONNECTING) {
        eventData = WL_NetworkState.NET_CONNECTING_STATE
      } else if (this.socket.readyState === WebSocket.OPEN) {
        eventData = WL_NetworkState.NET_CONNECTED_STATE
        this.isConnected = true

        setTimeout(this.processSending.bind(this), 0)
      }

      const netEvent: WL_NetworkEvent = {
        eventId: WL_NetworkEventID.NET_STATE_IND_EVT,
        eventData,
      }

      this.postToMain(netEvent)
    }
  }

  private onSocketRecv(event: MessageEvent): void {
    if (this.currentRecv < this.maxRecvBufSize) {
      const recvData = new Uint8Array(event.data)

      if (recvData.length > 0) {
        this.recvBuffer.set(recvData, this.currentRecv)
        this.currentRecv += recvData.length

        while (this.currentRecv >= WeilaMsgHeader.msgHeaderLen) {
          const weilaHeader = WeilaMsgHeader.parseFromBuffer(this.recvBuffer)

          if (!weilaHeader) {
            break
          }

          const headerValue = weilaHeader.getValue()

          if (
            headerValue.length < WeilaMsgHeader.msgHeaderLen ||
            headerValue.length > this.maxRecvBufSize
          ) {
            this.currentRecv = 0
            this.socket?.close()
            break
          }

          if (this.currentRecv >= headerValue.length) {
            const wlMsgData: WL_PbMsgData = {
              header: headerValue,
              pbMsgData: this.recvBuffer.slice(WeilaMsgHeader.msgHeaderLen, headerValue.length),
            }

            this.recvBuffer.copyWithin(0, headerValue.length, this.currentRecv)
            this.currentRecv -= headerValue.length

            const netEvent: WL_NetworkEvent = {
              eventId: WL_NetworkEventID.NET_MSG_RECV_IND_EVT,
              eventData: wlMsgData,
            }

            this.postToMain(netEvent)
          } else {
            break
          }
        }
      }
    }
  }

  private onSocketClose(_event: CloseEvent): void {
    if (this.socket) {
      this.socket = undefined
    }

    const netEvent: WL_NetworkEvent = {
      eventId: WL_NetworkEventID.NET_STATE_IND_EVT,
      eventData: WL_NetworkState.NET_DISCONNECTED_STATE,
    }

    this.isConnected = false
    this.postToMain(netEvent)
  }

  private disconnect(code: number, reason?: string) {
    if (this.socket) {
      const netEvent: WL_NetworkEvent = {
        eventId: WL_NetworkEventID.NET_STATE_IND_EVT,
        eventData: WL_NetworkState.NET_DISCONNECTING_STATE,
      }

      this.postToMain(netEvent)

      this.socket.close(code, reason || 'normal close')
      this.socket = undefined
      this.isConnected = false

      this.sendingPbMsgList = []
    }
  }

  private onSocketError(event: Event): void {
    this.disconnect(3000, JSON.stringify(event))

    const netEvent: WL_NetworkEvent = {
      eventId: WL_NetworkEventID.NET_EXCEPTION_IND_EVT,
      eventData: JSON.stringify(event),
    }

    this.isConnected = false
    this.postToMain(netEvent)
  }

  private connect() {
    try {
      if (this.socket === undefined) {
        this.socket = new WebSocket(this.webSockAddr ? this.webSockAddr : getWebsocketAddr())

        this.socket.binaryType = 'arraybuffer'
        this.socket.addEventListener('open', this.onSocketOpen.bind(this))
        this.socket.addEventListener('message', this.onSocketRecv.bind(this))
        this.socket.addEventListener('close', this.onSocketClose.bind(this))
        this.socket.addEventListener('error', this.onSocketError.bind(this))
      }
    } catch (e) {
      this.socket = undefined

      const netEvent: WL_NetworkEvent = {
        eventId: WL_NetworkEventID.NET_EXCEPTION_IND_EVT,
        eventData: e,
      }

      this.isConnected = false
      this.postToMain(netEvent)
    }
  }

  private processSending(): void {
    const socket = this.socket

    if (!this.isConnected || !socket || socket.readyState !== WebSocket.OPEN) {
      return
    }

    const data = this.sendingPbMsgList.shift()

    if (data !== undefined) {
      socket.send(data)
      setTimeout(this.processSending.bind(this), 0)
    }
  }

  private onMessage(event: MessageEvent): void {
    const netEvent: WL_NetworkEvent = event.data

    switch (netEvent.eventId) {
      case WL_NetworkEventID.NET_WEBSOCK_ADDR_SET_EVT:
        {
          const addr = netEvent.eventData
          this.webSockAddr = isWebsockAddr(addr) ? addr : undefined
        }

        break

      case WL_NetworkEventID.NET_CONNECT_EVT:
        {
          this.connect()
        }

        break

      case WL_NetworkEventID.NET_DISCONNECT_EVT:
        {
          this.disconnect(1000, '正常断网')
        }

        break

      case WL_NetworkEventID.NET_SEND_DATA_EVT:
        {
          const payload = netEvent.eventData
          const bytes = payload instanceof Uint8Array ? new Uint8Array(payload) : new Uint8Array()
          this.sendingPbMsgList.push(bytes)
          setTimeout(this.processSending.bind(this), 0)
        }

        break
    }
  }
}

const network = new Network()

network.start()

/**
 * SAFETY: worker-rspack-loader replaces this module under rspack (inert there); vitest and Node run the class inline.
 */
export default Network
