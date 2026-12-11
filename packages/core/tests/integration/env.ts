import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { loadEnvFile } from 'node:process'

const PACKAGE = join(dirname(fileURLToPath(import.meta.url)), '../..')
const ENV_FILE = join(PACKAGE, 'tests/integration/.env.integration')

export interface AccountCredentials {
  account: string
  password: string
  countryCode: string
}

export interface IntegrationEnv {
  account: string
  password: string
  countryCode: string
  appId: string
  appKey: string
  webSock: string
  md5: boolean
  sessionId?: string
  sessionType?: number
  peer?: AccountCredentials
}

export function readIntegrationEnv(): IntegrationEnv | null {
  if (existsSync(ENV_FILE)) loadEnvFile(ENV_FILE)

  const account = process.env.WEILA_TEST_ACCOUNT
  const password = process.env.WEILA_TEST_PASSWORD
  const appId = process.env.WEILA_TEST_APP_ID
  const appKey = process.env.WEILA_TEST_APP_KEY

  if (!account || !password || !appId || !appKey) return null

  const peerAccount = process.env.WEILA_TEST_PEER_ACCOUNT
  const peerPassword = process.env.WEILA_TEST_PEER_PASSWORD

  return {
    account,
    password,
    countryCode: process.env.WEILA_TEST_COUNTRY_CODE ?? '0',
    appId,
    appKey,
    webSock: process.env.WEILA_TEST_WSS ?? 'wss://api.voischat.cn/voischat/bridge',
    md5: process.env.WEILA_TEST_MD5 === 'true',
    sessionId: process.env.WEILA_TEST_SESSION_ID,
    sessionType: process.env.WEILA_TEST_SESSION_TYPE
      ? Number(process.env.WEILA_TEST_SESSION_TYPE)
      : undefined,
    peer:
      peerAccount && peerPassword
        ? {
            account: peerAccount,
            password: peerPassword,
            countryCode: process.env.WEILA_TEST_PEER_COUNTRY_CODE ?? '0',
          }
        : undefined,
  }
}
