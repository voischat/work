import 'fake-indexeddb/auto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { beforeAll, describe, expect, it } from 'vitest'
import { stubAudioGlobals } from '../../src/audio/audio-fakes'
import { WL_ConfigID, setConfigData } from '@vois/weila-sdk-runtime/main/config'
import { createWeilaCore } from '../../src/core'

stubAudioGlobals()

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')

function dataUrl(file: string, mime: string): string {
  return `data:${mime};base64,${readFileSync(join(ROOT, '../core-runtime/src/assets', file)).toString('base64')}`
}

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
})

describe('the real composition initializes audio with the shared fakes', () => {
  it('initializes the core and then the audio system in plain Node', async () => {
    const core = createWeilaCore()

    await expect(core.weila_init()).resolves.toBe(true)
    await expect(core.weila_audioInit()).resolves.toBe(true)
  })
})
