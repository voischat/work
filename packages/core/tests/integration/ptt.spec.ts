import { integrationEnv, test } from './fixtures'
import { CHROMIUM_CAPABILITIES, pickSession } from './harness'
import { openPeerBrowserSession } from './peer-browser'
import { scenarioExpect } from './expect-bridge'
import type { Scenario, ScenarioCapability, ScenarioContext } from './scenarios/types'
import { pttScenarios, recordedBurstScenarios } from './scenarios/cross-account'

test.skip(
  !integrationEnv,
  'Set WEILA_TEST_ACCOUNT, WEILA_TEST_PASSWORD, WEILA_TEST_APP_ID, and WEILA_TEST_APP_KEY in tests/integration/.env.integration.',
)

const openPeer = () => openPeerBrowserSession(integrationEnv!, integrationEnv!.peer!)

test.describe('PTT signaling, delivery and recorded bursts', () => {
  for (const scenario of [...pttScenarios(openPeer), ...recordedBurstScenarios()]) {
    runScenario(scenario, async ({ core }) => {
      const target = pickSession(await core.sessions(), integrationEnv!)

      return { session: core, env: integrationEnv!, target, expect: scenarioExpect }
    })
  }
})

function runScenario(
  scenario: Scenario,
  ctx: (fixtures: { core: CoreSession }) => Promise<ScenarioContext>,
): void {
  const unmet = scenario.requires.filter(
    (capability: ScenarioCapability) => !CHROMIUM_CAPABILITIES[capability],
  )

  if (unmet.length > 0) {
    const reason = scenario.skipReason ?? `unmet capabilities:${unmet.join(',')}`

    test.skip(`${scenario.name} [skipped: ${reason}]`, () => {}, { timeout: scenario.timeoutMs })

    return
  }

  test(scenario.name, { timeout: scenario.timeoutMs }, async ({ core }) => {
    await scenario.run(await ctx({ core }))
  })
}
