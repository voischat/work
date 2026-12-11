import { AUDIO_MESSAGE_TYPE, MSG_SEND_EVENT, SENT_STATUS } from '../constants'
import type { Scenario } from './types'

export const messageScenarios: Scenario[] = [
  {
    name: 'sends a text message and stores it as sent',
    requires: [],
    timeoutMs: 30_000,
    async run({ session, target, expect }) {
      const text = `[sdk-int] text ${Date.now()}`

      await expect(session.sendText(target.sessionId, target.sessionType, text)).resolves.toBe(true)

      await waitForRow(
        session,
        target,
        (message) => message.textData === text && message.status === SENT_STATUS,
      )

      expect(
        session
          .events()
          .some((event) => event.eventId === MSG_SEND_EVENT && event.text.includes(text)),
      ).toBe(true)
    },
  },
  {
    name: 'sends an audio message and stores its frame count',
    requires: [],
    timeoutMs: 30_000,
    async run({ session, target, expect }) {
      const startedAt = Math.floor(Date.now() / 1000)

      await expect(session.sendAudio(target.sessionId, target.sessionType, 4, 160)).resolves.toBe(
        true,
      )

      await waitForRow(
        session,
        target,
        (message) =>
          message.msgType === AUDIO_MESSAGE_TYPE &&
          (message.frameCount ?? 0) === 4 &&
          message.status === SENT_STATUS &&
          message.created >= startedAt - 5,
      )
    },
  },
]

function waitForRow(
  session: import('../adapter').IntegrationSession,
  target: import('../adapter').SessionTarget,
  predicate: (message: import('../adapter').StoredMessage) => boolean,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 15_000

    const tick = async (): Promise<void> => {
      const messages = await session.latestMessages(target.sessionId, target.sessionType)

      if (messages.some(predicate)) {
        resolve()

        return
      }

      if (Date.now() > deadline) {
        reject(new Error('the stored message row never appeared'))

        return
      }

      setTimeout(() => void tick(), 500)
    }

    void tick()
  })
}
