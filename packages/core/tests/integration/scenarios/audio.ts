import { AUDIO_MESSAGE_TYPE, PTT_PLAY_EVENT, SENT_STATUS, AUDIO_READY_EVENT } from '../constants'
import type { Scenario } from './types'

function isPttPlayInd(value: unknown): value is { indData: { state: number; source: number } } {
  return typeof value === 'object' && value !== null && 'indData' in value
}

function isAudioMessage(value: unknown): value is { audioData: { frameCount?: number } } {
  return typeof value === 'object' && value !== null && 'audioData' in value
}

export const audioFailureScenarios: Scenario[] = [
  {
    name: 'a 404 audio message fails loudly instead of silently',
    requires: [],
    timeoutMs: 30_000,
    async run({ session, expect }) {
      const indications: Array<{ state?: number; source?: number }> = []

      session.onEvent((eventId: number, eventData: unknown) => {
        if (eventId !== PTT_PLAY_EVENT) return

        if (!isPttPlayInd(eventData)) return

        indications.push({ state: eventData.indData.state, source: eventData.indData.source })
      })

      const played = await session.playSingle({
        combo_id: `probe-404-${Date.now()}`,
        senderId: 1,
        sessionId: '0',
        sessionType: 0,
        msgId: 1,
        msgType: AUDIO_MESSAGE_TYPE,
        created: Math.floor(Date.now() / 1000),
        autoReply: 0,
        status: SENT_STATUS,
        audioData: {
          audioUrl: 'https://weilaaudio.oss-cn-shenzhen.aliyuncs.com/removed-by-server.wav',
          frameCount: 0,
        },
      })

      expect(played).toBe(false)
      expect(indications).toContainEqual({ state: 2, source: 2 })
    },
  },
]

export const audioPrefetchScenarios: Scenario[] = [
  {
    name: 'history audio messages get prefetched with duration',
    requires: [],
    timeoutMs: 45_000,
    async run({ session, target, expect }) {
      const readyFrameCounts: number[] = []

      session.onEvent((eventId: number, eventData: unknown) => {
        if (eventId !== AUDIO_READY_EVENT) return

        if (!isAudioMessage(eventData)) return

        readyFrameCounts.push(eventData.audioData.frameCount ?? 0)
      })

      await session.latestMessages(target.sessionId, target.sessionType, 20)

      const deadline = Date.now() + 20_000

      while (Date.now() < deadline && readyFrameCounts.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, 500))
      }

      expect(readyFrameCounts.length).toBeGreaterThan(0)

      for (const frameCount of readyFrameCounts) {
        expect(frameCount).toBeGreaterThan(0)
      }

      const messages = await session.latestMessages(target.sessionId, target.sessionType, 20)

      const withDuration = messages.filter(
        (message) => message.msgType === AUDIO_MESSAGE_TYPE && (message.frameCount ?? 0) > 0,
      )

      expect(withDuration.length).toBeGreaterThan(0)
    },
  },
]
