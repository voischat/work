import 'fake-indexeddb/auto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readIntegrationEnv } from '../../../../core/tests/integration/env'
import { NodeCoreSession, ensureSession } from './harness'
import { realAudioPorts } from './real-audio'
import { audioFailureScenarios } from '../../../../core/tests/integration/scenarios/audio'
import type { Scenario } from '../../../../core/tests/integration/scenarios/types'
import type { SessionTarget } from '../../../../core/tests/integration/adapter'

const integrationEnv = readIntegrationEnv()
const suite = integrationEnv ? describe : describe.skip

const audioPorts = realAudioPorts()

let session: NodeCoreSession | null = null
let target: SessionTarget | null = null

suite('headless audio failure handling', () => {
  beforeAll(async () => {
    session = await NodeCoreSession.open(integrationEnv!, undefined, audioPorts)
    await session.login()
    await session.waitForReady()
    target = await ensureSession(session, integrationEnv!)
  }, 90_000)

  afterAll(async () => {
    await session?.close()
  })

  for (const scenario of audioFailureScenarios) {
    runScenario(scenario)
  }
})

function runScenario(scenario: Scenario): void {
  const unmet = scenario.requires.filter(
    (capability: import('../../../../core/tests/integration/adapter').ScenarioCapability) =>
      !NodeCoreSession.capabilities[capability],
  )

  if (unmet.length > 0) {
    const reason = scenario.skipReason ?? `unmet capabilities:${unmet.join(',')}`

    it.skip(`${scenario.name} [skipped: ${reason}]`, () => {}, scenario.timeoutMs)

    return
  }

  it(
    scenario.name,
    async () => {
      await scenario.run({
        session: session!,
        env: integrationEnv!,
        target: target!,
        expect,
      })
    },
    scenario.timeoutMs,
  )
}
