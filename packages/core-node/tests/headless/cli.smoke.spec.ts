import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import type { IntegrationEnv } from '../../../core/tests/integration/env'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const NODE_BUNDLE = join(ROOT, 'dist/node.mjs')
const CLI = join(ROOT, '../cli/src/cli.ts')
const ENV_FILE = join(ROOT, '../core/tests/integration/.env.integration')

const bundleReady = existsSync(NODE_BUNDLE) && existsSync(CLI)

function runCli(args: string[], extraEnv: NodeJS.ProcessEnv = {}) {
  const result = spawnSync(process.execPath, [CLI, ...args], {
    cwd: ROOT,
    encoding: 'utf8',
    timeout: 120_000,
    env: { ...process.env, ...extraEnv },
  })

  return result
}

interface CliOutput {
  ok?: boolean
  error?: string
  userId?: number
  tokenLength?: number
}

function isCliOutput(value: unknown): value is CliOutput {
  return typeof value === 'object' && value !== null
}

function lastJsonLine(stdout: string): CliOutput {
  const lines = stdout.split('\n').filter((line) => line.trim() !== '')
  const last = lines.at(-1)

  if (last === undefined) throw new Error('CLI printed nothing')

  const value: unknown = JSON.parse(last)

  if (!isCliOutput(value)) {
    throw new Error('CLI output is not a JSON object')
  }

  return value
}

function readIntegrationEnv(): IntegrationEnv | null {
  if (!existsSync(ENV_FILE)) return null

  process.loadEnvFile(ENV_FILE)

  const account = process.env.WEILA_TEST_ACCOUNT
  const password = process.env.WEILA_TEST_PASSWORD

  if (!account || !password) return null

  return {
    account,
    password,
    countryCode: process.env.WEILA_TEST_COUNTRY_CODE ?? '0',
    appId: process.env.WEILA_TEST_APP_ID ?? '',
    appKey: process.env.WEILA_TEST_APP_KEY ?? '',
    webSock: process.env.WEILA_TEST_WSS ?? 'wss://api.voischat.cn/voischat/bridge',
    md5: process.env.WEILA_TEST_MD5 === 'true',
  }
}

const conditional = bundleReady ? describe : describe.skip

conditional('the weila CLI drives the Node core', () => {
  it('initializes without a backend', () => {
    const result = runCli(['init', '--json'])

    expect(result.status).toBe(0)
    expect(lastJsonLine(result.stdout)).toMatchObject({ ok: true })
  }, 120_000)

  const env = readIntegrationEnv()
  const backend = env ? it : it.skip

  backend(
    'logs the test account in and reads sessions',
    () => {
      const login = runCli(['login', '--json'])

      expect(login.status).toBe(0)
      const loginJson = lastJsonLine(login.stdout)

      expect(loginJson).toMatchObject({ ok: true })
      expect(Number(loginJson.userId)).toBeGreaterThan(0)
      expect(Number(loginJson.tokenLength)).toBeGreaterThan(0)

      const sessions = runCli(['sessions', '--json'])

      expect(sessions.status).toBe(0)
      expect(lastJsonLine(sessions.stdout)).toMatchObject({ ok: true })
    },
    120_000,
  )
})
