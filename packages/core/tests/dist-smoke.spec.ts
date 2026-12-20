import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import vm from 'node:vm'
import type { Browser, Page } from '@playwright/test'
import { chromium, expect, test } from '@playwright/test'
import { startServer } from './server.ts'

interface ContractBaseline {
  exports: string[]
  assets: string[]
}

const PACKAGE = process.cwd()

const baseline: ContractBaseline = JSON.parse(
  readFileSync(join(PACKAGE, 'artifacts/contract-baseline.json'), 'utf8'),
)

let server: Awaited<ReturnType<typeof startServer>>
let browser: Browser
let page: Page
const consoleErrors: string[] = []

function AudioWorkletProcessor() {}

test.beforeAll(async () => {
  server = await startServer()
  browser = await chromium.launch()
  page = await browser.newPage()
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(error.message))
  await page.goto(server.url)
  await page.waitForFunction(() => window.__ready === true)
})

test.afterAll(async () => {
  await browser?.close()
  await server?.close()
})

test('exports match the contract baseline', async () => {
  const names = await page.evaluate(() => Object.keys(window.__sdk).toSorted())
  expect(names).toEqual(baseline.exports)
})

test('wasm and wav assets are served with a body', async () => {
  for (const asset of baseline.assets) {
    const result = await page.evaluate(async (path) => {
      const response = await fetch(`/dist/assets/${path}`)

      return { status: response.status, bytes: (await response.arrayBuffer()).byteLength }
    }, asset)

    expect(result.status, asset).toBe(200)
    expect(result.bytes, asset).toBeGreaterThan(0)
  }
})

test('keeps ali-oss out of the eager bundle and imports it only on demand', () => {
  const sdk = readFileSync(join(PACKAGE, 'dist/sdk.mjs'), 'utf8')

  expect(sdk).not.toContain('x-oss-')
  expect(sdk).toContain('import("ali-oss")')
})

test('keeps the protobuf schema out of the sdk-data entry', () => {
  const sdkData = readFileSync(join(PACKAGE, 'dist/sdk-data.mjs'), 'utf8')

  expect(sdkData.length).toBeLessThan(32 * 1024)
  expect(sdkData).not.toContain('$root')
  expect(sdkData).not.toContain('.roots')
})

test('createWeilaCore builds a core in the browser', async () => {
  const result = await page.evaluate(() => {
    try {
      const core = window.__sdk.createWeilaCore()

      return core ? 'ok' : 'missing'
    } catch (error) {
      return String(error)
    }
  })

  expect(result).toBe('ok')
})

test('worklet bundles register their processors', () => {
  const registered: string[] = []

  const sandbox = {
    AudioWorkletProcessor,
    Blob,
    console,
    currentTime: 0,
    registerProcessor: (name: string) => registered.push(name),
    sampleRate: 48000,
    URL,
  }

  for (const file of ['player.worklet.iife.js', 'recorder.worklet.iife.js'])
    vm.runInNewContext(readFileSync(join(PACKAGE, 'dist/worklets', file), 'utf8'), sandbox)
  expect(registered).toEqual(['weila_player_processor', 'weila_recorder_processor'])
})

test('the page records no console errors', () => {
  expect(consoleErrors).toEqual([])
})
