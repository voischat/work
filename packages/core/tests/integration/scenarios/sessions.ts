import { waitFor } from '../adapter'
import type { Scenario } from './types'

export const sessionScenarios: Scenario[] = [
  {
    name: 'updates a session setting and restores it',
    requires: [],
    timeoutMs: 30_000,
    async run({ session, target, expect }) {
      const original = await session.getSessionSetting(target.sessionId, target.sessionType)
      const next = { mute: !original?.mute, tts: !original?.tts }

      await expect(
        session.updateSessionSetting(target.sessionId, target.sessionType, next),
      ).resolves.toBe(true)

      for (let attempt = 0; attempt < 20; attempt++) {
        const current = await session.getSessionSetting(target.sessionId, target.sessionType)

        if (current?.mute === next.mute && current?.tts === next.tts) break

        await new Promise((resolve) => setTimeout(resolve, 500))
      }

      await expect(
        session.getSessionSetting(target.sessionId, target.sessionType),
      ).resolves.toEqual(next)

      await session.updateSessionSetting(target.sessionId, target.sessionType, {
        mute: original?.mute ?? false,
        tts: original?.tts ?? true,
      })
    },
  },
  {
    name: 'marks a session read up to its last message',
    requires: [],
    timeoutMs: 30_000,
    async run({ session, target, expect }) {
      const before = await session.getSessionFromDb(target.sessionId, target.sessionType)
      const lastMsgId = before?.lastMsgId ?? 0

      await expect(
        session.setSessionMsgRead(target.sessionId, target.sessionType, lastMsgId),
      ).resolves.toBe(true)

      await waitFor(
        async () =>
          (await session.getSessionFromDb(target.sessionId, target.sessionType))?.readMsgId ===
          lastMsgId,
        { timeoutMs: 15_000, what: 'the read marker to reach the last message' },
      )

      await expect(session.getSessionFromDb(target.sessionId, target.sessionType)).resolves.toEqual(
        expect.objectContaining({ readMsgId: lastMsgId }),
      )
    },
  },
  {
    name: 'sets and clears the active session',
    requires: [],
    timeoutMs: 30_000,
    async run({ session, target, expect }) {
      await expect(session.setActiveSession(target.sessionId, target.sessionType)).resolves.toBe(
        true,
      )
      session.clearActiveSession()
    },
  },
]
