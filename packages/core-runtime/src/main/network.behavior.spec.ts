import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WL_NetworkEvent, WL_NetworkEventID } from './internal-data'
import WeilaMsgHeader from '../proto/pb-msg-header'
import Network from './network'

class FakeWebSocket {
  static CONNECTING = 0
  static OPEN = 1
  static CLOSING = 2
  static CLOSED = 3

  static instances: FakeWebSocket[] = []

  binaryType = ''
  readyState = FakeWebSocket.CONNECTING
  sent: Uint8Array[] = []
  private listeners = new Map<string, ((event: Event) => void)[]>()

  constructor(public url: string) {
    FakeWebSocket.instances.push(this)
  }

  addEventListener(type: string, listener: (event: Event) => void): void {
    const list = this.listeners.get(type) ?? []
    list.push(listener)
    this.listeners.set(type, list)
  }

  send(data: Uint8Array): void {
    this.sent.push(data)
  }

  close(): void {
    this.readyState = FakeWebSocket.CLOSED
  }

  open(): void {
    this.readyState = FakeWebSocket.OPEN
    this.fire('open')
  }

  fire(type: string): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(new Event(type))
    }
  }

  fireMessage(data: Uint8Array): void {
    for (const listener of this.listeners.get('message') ?? []) {
      listener(new MessageEvent('message', { data }))
    }
  }
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 10))
}

function connect(network: Network): FakeWebSocket {
  network.send({ eventId: WL_NetworkEventID.NET_WEBSOCK_ADDR_SET_EVT, eventData: 'wss://test' })
  network.send({ eventId: WL_NetworkEventID.NET_CONNECT_EVT, eventData: null })

  const socket = FakeWebSocket.instances.at(-1)

  if (!socket) throw new Error('connect did not create a socket')

  return socket
}

describe('network send queue', () => {
  beforeEach(() => {
    vi.stubGlobal('WebSocket', FakeWebSocket)
    FakeWebSocket.instances.length = 0
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps frames queued while the socket is not open and flushes them on open', async () => {
    const network = new Network(() => {})
    const socket = connect(network)
    const frame = new Uint8Array([1, 2, 3])

    network.send({ eventId: WL_NetworkEventID.NET_SEND_DATA_EVT, eventData: frame })
    await settle()

    expect(socket.readyState).toBe(FakeWebSocket.CONNECTING)
    expect(socket.sent).toEqual([])

    socket.open()
    await settle()

    expect(socket.sent).toEqual([frame])
  })

  it('sends queued frames in order once the socket opens', async () => {
    const network = new Network(() => {})
    const socket = connect(network)
    const first = new Uint8Array([1])
    const second = new Uint8Array([2])

    network.send({ eventId: WL_NetworkEventID.NET_SEND_DATA_EVT, eventData: first })
    network.send({ eventId: WL_NetworkEventID.NET_SEND_DATA_EVT, eventData: second })
    socket.open()
    await settle()

    expect(socket.sent).toEqual([first, second])
  })

  it('closes the socket when a frame length cannot advance the receive buffer', async () => {
    const network = new Network(() => {})
    const socket = connect(network)
    socket.open()

    const header = new WeilaMsgHeader()
    header.value = {
      length: 0,
      version: 1,
      flag: 0,
      serviceID: 15,
      commandID: 16,
      seqNum: 1,
      reserved: 0,
    }

    socket.fireMessage(header.serializeToBuffer())
    await settle()

    expect(socket.readyState).toBe(FakeWebSocket.CLOSED)
  })

  it('drops queued frames on an explicit disconnect', async () => {
    const network = new Network(() => {})
    connect(network)

    network.send({ eventId: WL_NetworkEventID.NET_SEND_DATA_EVT, eventData: new Uint8Array([9]) })
    await settle()

    network.send({ eventId: WL_NetworkEventID.NET_DISCONNECT_EVT, eventData: null })
    await settle()

    const nextSocket = connect(network)
    nextSocket.open()
    await settle()

    expect(nextSocket.sent).toEqual([])
  })

  it('delivers socket state and received frames to the receiver', async () => {
    const received: WL_NetworkEvent[] = []

    const network = new Network((event) => {
      received.push(event)
    })

    const socket = connect(network)
    socket.open()
    await settle()

    expect(received.some((event) => event.eventId === WL_NetworkEventID.NET_STATE_IND_EVT)).toBe(
      true,
    )

    const header = new WeilaMsgHeader()
    header.value = {
      length: 16,
      version: 1,
      flag: 0,
      serviceID: 7,
      commandID: 8,
      seqNum: 1,
      reserved: 0,
    }

    socket.fireMessage(header.serializeToBuffer())
    await settle()

    const recvEvent = received.find(
      (event) => event.eventId === WL_NetworkEventID.NET_MSG_RECV_IND_EVT,
    )

    expect(recvEvent).toBeDefined()
  })

  it('resolves the address from NET_WEBSOCK_ADDR_SET_EVT', async () => {
    const network = new Network(() => {})

    network.send({ eventId: WL_NetworkEventID.NET_WEBSOCK_ADDR_SET_EVT, eventData: 'wss://test' })
    network.send({ eventId: WL_NetworkEventID.NET_CONNECT_EVT, eventData: null })

    expect(FakeWebSocket.instances.at(-1)?.url).toBe('wss://test')
  })
})
