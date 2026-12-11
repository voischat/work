import { DATA_PREPARE_EVENT } from '../constants'
import type { Scenario } from './types'

export const loginScenarios: Scenario[] = [
  {
    name: 'logs in and syncs the account sessions',
    requires: [],
    timeoutMs: 90_000,
    async run({ session, expect }) {
      const summary = session.loginSummary ?? (await session.login())

      expect(summary.userId).toBeGreaterThan(0)
      expect(summary.tokenLength).toBeGreaterThan(0)

      await session.waitForReady()
      await session.waitForSessions()

      expect(session.sessions().length).toBeGreaterThan(0)
    },
  },
  {
    name: 'emits the data prepare success event',
    requires: [],
    timeoutMs: 10_000,
    async run({ session, expect }) {
      expect(
        session
          .events()
          .some(
            (event) => event.eventId === DATA_PREPARE_EVENT && event.text.includes('"state":2'),
          ),
      ).toBe(true)
    },
  },
]
