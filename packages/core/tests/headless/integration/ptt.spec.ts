import 'fake-indexeddb/auto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readIntegrationEnv } from '../../integration/env'
import { stubAudioGlobals, stubRingDocument } from '../../../src/audio/audio-fakes'
import { NodeCoreSession, ensureSession } from './harness'
import { PeerCore } from './peer'
import { pttScenarios, recordedBurstScenarios } from '../../integration/scenarios/cross-account'
import type { Scenario } from '../../integration/scenarios/types'
import type { SessionTarget } from '../../integration/adapter'

const integrationEnv = readIntegrationEnv()
const suite = integrationEnv?.peer ? describe : describe.skip

const openPeer = () => PeerCore.open(integrationEnv!, integrationEnv!.peer!)

stubAudioGlobals()

stubRingDocument()

let session: NodeCoreSession | null = null
let target: SessionTarget | null = null

suite('headless PTT signaling and delivery', () => {
  beforeAll(async () => {
    session = await NodeCoreSession.open(integrationEnv!)
    await session.login()
    await session.waitForReady()
    target = await ensureSession(session, integrationEnv!)
  }, 90_000)

  afterAll(async () => {
    await session?.close()
  })

  for (const scenario of [...pttScenarios(openPeer), ...recordedBurstScenarios()]) {
    runScenario(scenario)
  }
})

function runScenario(scenario: Scenario): void {
  const unmet = scenario.requires.filter(
    (capability: import('../../integration/adapter').ScenarioCapability) =>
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
