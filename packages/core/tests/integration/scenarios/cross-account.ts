import {
  AUDIO_MESSAGE_TYPE,
  INDIVIDUAL_SESSION_TYPE,
  LOCATION_MESSAGE_TYPE,
  NEW_MESSAGE_EVENT,
  SENT_STATUS,
} from '../constants'
import { CAPABILITY_SKIP_REASONS } from '../adapter'
import type { Scenario } from './types'

interface PeerHandle {
  userId: number
  waitForMessage(options: {
    senderId: string
    sessionType: number
    text?: string
    msgType?: number
    sinceCreated?: number
    timeoutMs?: number
  }): Promise<Partial<import('../adapter').StoredMessage> | null>
  events(): Promise<Array<{ eventId: number; text: string }>>
  sendAudio(targetSessionId: string, sessionType: number): Promise<boolean>
  close(): Promise<void>
}

export type PeerOpener = () => Promise<PeerHandle>

export function receiveScenarios(openPeer: PeerOpener): Scenario[] {
  return [
    {
      name: 'receives a text and an audio message from another account',
      requires: ['crossAccount'],
      timeoutMs: 90_000,
      skipReason: CAPABILITY_SKIP_REASONS.crossAccount,
      async run({ session, expect }) {
        const peer = await openPeer()

        try {
          const senderId = String(session.loginSummary!.userId)
          const peerId = String(peer.userId)

          const text = `[sdk-int] recv ${Date.now()}`
          await expect(session.sendText(peerId, INDIVIDUAL_SESSION_TYPE, text)).resolves.toBe(true)

          const receivedText = await peer.waitForMessage({
            senderId,
            sessionType: INDIVIDUAL_SESSION_TYPE,
            text,
          })

          expect(receivedText?.textData).toBe(text)

          const peerEvents = await peer.events()

          expect(peerEvents.some((event) => event.eventId === NEW_MESSAGE_EVENT)).toBe(true)

          const startedAt = Math.floor(Date.now() / 1000)
          await expect(session.sendAudio(peerId, INDIVIDUAL_SESSION_TYPE, 4, 160)).resolves.toBe(
            true,
          )

          const receivedAudio = await peer.waitForMessage({
            senderId,
            sessionType: INDIVIDUAL_SESSION_TYPE,
            msgType: AUDIO_MESSAGE_TYPE,
            sinceCreated: startedAt - 5,
          })

          expect((receivedAudio?.audioUrl ?? '').length).toBeGreaterThan(0)
        } finally {
          await peer.close()
        }
      },
    },
  ]
}

export function recordedBurstScenarios(): Scenario[] {
  return [
    {
      name: 'records a PTT talk burst and stores the sent audio message',
      requires: ['realMic'],
      timeoutMs: 60_000,
      async run({ session, target, expect }) {
        const startedAt = Math.floor(Date.now() / 1000)

        await expect(session.audioInit()).resolves.toBe(true)
        await expect(session.talk(1600, target.sessionId, target.sessionType)).resolves.toEqual({
          granted: true,
          released: true,
        })

        const deadline = Date.now() + 20_000

        while (Date.now() < deadline) {
          const messages = await session.latestMessages(target.sessionId, target.sessionType)

          const found = messages.find(
            (message) =>
              message.msgType === AUDIO_MESSAGE_TYPE &&
              (message.frameCount ?? 0) >= 25 &&
              message.status === SENT_STATUS &&
              message.created >= startedAt - 5,
          )

          if (found) return

          await new Promise((resolve) => setTimeout(resolve, 500))
        }

        throw new Error('the recorded PTT message never appeared')
      },
    },
  ]
}

export function locationScenarios(openPeer: PeerOpener): Scenario[] {
  return [
    {
      name: 'receives a location message from another account',
      requires: ['crossAccount'],
      timeoutMs: 90_000,
      skipReason: CAPABILITY_SKIP_REASONS.crossAccount,
      async run({ session, expect }) {
        const peer = await openPeer()

        try {
          const senderId = String(session.loginSummary!.userId)
          const peerId = String(peer.userId)

          const startedAt = Math.floor(Date.now() / 1000)
          const name = `[sdk-int] loc ${Date.now()}`

          await expect(
            session.sendPosition(peerId, INDIVIDUAL_SESSION_TYPE, {
              locationType: 'gcj02',
              latitude: 22.543099,
              longitude: 114.057868,
              name,
              address: 'Shenzhen',
            }),
          ).resolves.toBe(true)

          const received = await peer.waitForMessage({
            senderId,
            sessionType: INDIVIDUAL_SESSION_TYPE,
            msgType: LOCATION_MESSAGE_TYPE,
            sinceCreated: startedAt - 5,
          })

          expect(received).not.toBeNull()
        } finally {
          await peer.close()
        }
      },
    },
  ]
}

export function pttScenarios(openPeer: PeerOpener): Scenario[] {
  return [
    {
      name: 'grants a talk burst and releases it',
      requires: ['audioSystem'],
      timeoutMs: 60_000,
      async run({ session, target, expect }) {
        await expect(session.audioInit()).resolves.toBe(true)

        await expect(session.talk(400, target.sessionId, target.sessionType)).resolves.toEqual({
          granted: true,
          released: true,
        })
      },
    },
    {
      name: 'delivers a ptt-by-data burst to the peer account',
      requires: ['crossAccount'],
      timeoutMs: 90_000,
      skipReason: CAPABILITY_SKIP_REASONS.crossAccount,
      async run({ session, expect }) {
        const peer = await openPeer()

        try {
          const peerId = String(peer.userId)

          await expect(session.sendPttByData(peerId, INDIVIDUAL_SESSION_TYPE)).resolves.toBe(true)

          const received = await peer.waitForMessage({
            senderId: String(session.loginSummary!.userId),
            sessionType: INDIVIDUAL_SESSION_TYPE,
            msgType: AUDIO_MESSAGE_TYPE,
            sinceCreated: Math.floor(Date.now() / 1000) - 5,
          })

          expect(received).not.toBeNull()
        } finally {
          await peer.close()
        }
      },
    },
  ]
}
