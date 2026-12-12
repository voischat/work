import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { WL_ConfigID, setConfigData } from '@vois/weila-sdk-runtime/main/config'
import { createWeilaCore } from '../../src/core'
import type { WL_InitOptions } from '@vois/weila-sdk-runtime/main/core'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

function dataUrl(file: string, mime: string): string {
  return `data:${mime};base64,${readFileSync(join(ROOT, '../core-runtime/src/assets', file)).toString('base64')}`
}

let initOptions: WL_InitOptions = {}

beforeAll(() => {
  setConfigData([
    {
      id: WL_ConfigID.WL_RES_RING_START_PLAY_ID,
      url: dataUrl('start_player.wav', 'audio/wav'),
      version: 1,
    },
    {
      id: WL_ConfigID.WL_RES_RING_STOP_PLAY_ID,
      url: dataUrl('stop_player.wav', 'audio/wav'),
      version: 1,
    },
    {
      id: WL_ConfigID.WL_RES_RING_START_RECORD_ID,
      url: dataUrl('start_record.wav', 'audio/wav'),
      version: 1,
    },
    {
      id: WL_ConfigID.WL_RES_RING_STOP_RECORD_ID,
      url: dataUrl('stop_record.wav', 'audio/wav'),
      version: 1,
    },
    {
      id: WL_ConfigID.WL_RES_DATA_OPUS_WASM_ID,
      url: dataUrl('opuslibs.wasm', 'application/wasm'),
      version: 1,
    },
  ])

  const appId = process.env.WEILA_TEST_APP_ID
  const appKey = process.env.WEILA_TEST_APP_KEY
  const webSock = process.env.WEILA_TEST_WSS

  if (appId && appKey && webSock) {
    initOptions = { appId, appKey, webSock }
  }
})

describe('the core composes and initializes in plain Node', () => {
  it('resolves weila_init without a browser', async () => {
    const core = createWeilaCore()

    await expect(core.weila_init(initOptions)).resolves.toBe(true)
  })
})
