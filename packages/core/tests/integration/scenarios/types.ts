import { expect } from 'vitest'

export type ScenarioExpect = typeof expect

export interface ScenarioContext {
  session: import('../adapter').IntegrationSession
  env: import('../env').IntegrationEnv
  target: import('../adapter').SessionTarget
  expect: ScenarioExpect
}

export interface Scenario {
  name: string
  requires: import('../adapter').ScenarioCapability[]
  timeoutMs: number
  run: (ctx: ScenarioContext) => Promise<void>
  skipReason?: string
}
