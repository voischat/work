import { WL_NetworkEvent, WL_NetworkEventID, WL_NetworkState, WL_PbMsgData } from './internal-data'
import WeilaMsgHeader from '../proto/pb-msg-header'
import { getWebsocketAddr } from './utils'

type NetworkMessageHandler = (event: WL_NetworkEvent) => void

function isWebsockAddr(value: unknown): value is string {
  return typeof value === 'string'
}

class Network {
  private readonly onMessage: NetworkMessageHandler
  private readonly maxRecvBufSize = 1024 * 1024
  private socket?: WebSocket
  private recvBuffer: Uint8Array
  private currentRecv: number
  private isConnected: boolean
  private sendingPbMsgList: Uint8Array<ArrayBuffer>[]
  private webSockAddr?: string

  constructor(onMessage: NetworkMessageHandler) {
    this.onMessage = onMessage
    this.recvBuffer = new Uint8Array(this.maxRecvBufSize)
    this.currentRecv = 0
    this.isConnected = false
    this.sendingPbMsgList = []
  }

  public send(event: WL_NetworkEvent): void {
    switch (event.eventId) {
      case WL_NetworkEventID.NET_WEBSOCK_ADDR_SET_EVT:
        {
          const addr = event.eventData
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
          const payload = event.eventData
          const bytes = payload instanceof Uint8Array ? new Uint8Array(payload) : new Uint8Array()
          this.sendingPbMsgList.push(bytes)
          setTimeout(this.processSending.bind(this), 0)
        }

        break
    }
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

      this.onMessage(netEvent)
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

            this.onMessage(netEvent)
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
    this.onMessage(netEvent)
  }

  private disconnect(code: number, reason?: string) {
    if (this.socket) {
      const netEvent: WL_NetworkEvent = {
        eventId: WL_NetworkEventID.NET_STATE_IND_EVT,
        eventData: WL_NetworkState.NET_DISCONNECTING_STATE,
      }

      this.onMessage(netEvent)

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
    this.onMessage(netEvent)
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
      this.onMessage(netEvent)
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
}

export default Network
