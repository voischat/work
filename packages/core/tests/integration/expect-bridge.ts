import { expect as playwrightExpect } from '@playwright/test'
import type { ScenarioExpect } from './scenarios/types'

/** SAFETY: both runners satisfy the matcher subset the scenarios use (toBe, toEqual, toMatchObject, resolves, objectContaining). */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
export const scenarioExpect = playwrightExpect as ScenarioExpect
