import type { PeerHandle } from './scenarios/cross-account'
import { CoreSession } from './harness'
import type { AccountCredentials, IntegrationEnv } from './env'

export async function openPeerBrowserSession(
  env: IntegrationEnv,
  peer: AccountCredentials,
): Promise<PeerHandle> {
  if (!peer) throw new Error('the integration env carries no peer credentials')

  const session = await CoreSession.open(env, peer)
  const summary = await session.login()

  return {
    userId: summary.userId,
    async waitForMessage(options: {
      senderId: string
      sessionType: number
      text?: string
      msgType?: number
      sinceCreated?: number
      timeoutMs?: number
    }) {
      const deadline = Date.now() + (options.timeoutMs ?? 20_000)

      while (Date.now() < deadline) {
        const messages = await session.latestMessages(options.senderId, options.sessionType, 10)

        const found = messages.find((message) => {
          if (options.text !== undefined && message.textData !== options.text) return false

          if (options.msgType !== undefined && message.msgType !== options.msgType) return false

          if (options.sinceCreated !== undefined && message.created < options.sinceCreated)
            return false

          return true
        })

        if (found) return found

        await new Promise((resolve) => setTimeout(resolve, 500))
      }

      return null
    },
    async events() {
      return session.events()
    },
    async sendAudio(targetSessionId: string, sessionType: number) {
      return session.sendAudio(targetSessionId, sessionType, 4, 160)
    },
    async close() {
      await session.close()
    },
  }
}
