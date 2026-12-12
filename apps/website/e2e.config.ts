import type { E2EConfig } from 'e2e'
import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

import process from 'node:process'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { web } from '@e2e-dev/web'

const app = {
  url: process.env.APP_URL ?? 'https://localhost:5199',
  command: {
    executable: 'pnpm',
    args: [
      'dev:prod',
      '--port',
      '5199',
      '--strictPort',
    ],
    inheritEnv: ['WEILA_QA_ACCOUNT', 'WEILA_QA_PASSWORD'],
    startupTimeout: 120_000,
    log: '.e2e/logs/app.log',
  },
}

const magpie = createOpenAICompatible({
  name: 'magpie',
  baseURL: process.env.MAGPIE_GATEWAY_URL ?? 'http://127.0.0.1:3425/v1',
  apiKey: process.env.MAGPIE_GATEWAY_KEY
    ?? (() => {
      try {
        return JSON.parse(readFileSync(join(homedir(), '.config/magpie/caller-keys.json'), 'utf8'))[0].secret
      }
      catch {
        return ''
      }
    })(),
})

export default {
  agents: {
    default: {
      model: magpie('remote-magpie/opencode-go/glm-5.3-flash'),
      system: 'You are a thorough QA agent. Verify every outcome.',
    },
  },
  targets: [
    {
      engine: web({
        viewport: { width: 1440, height: 900 },
      }),
      app,
    },
  ],
  credentials: {
    qa: {
      username: process.env.WEILA_QA_ACCOUNT ?? '',
      password: () => process.env.WEILA_QA_PASSWORD ?? '',
    },
  },
  workers: 1,
} satisfies E2EConfig
