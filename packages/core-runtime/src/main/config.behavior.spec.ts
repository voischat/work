import 'fake-indexeddb/auto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WLConfig } from './config'

describe('WLConfig.fetchUrl', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('rejects a non-2xx response instead of resolving its body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 })),
    )

    await expect(WLConfig.fetchUrl('/assets/start_player.wav')).rejects.toThrow('HTTP 404')
  })
})

describe('WLConfig.loadResource', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('rejects an asset whose body is not a WAV file', async () => {
    vi.spyOn(WLConfig, 'fetchUrl').mockResolvedValue(new ArrayBuffer(4))

    await expect(WLConfig.loadResource()).rejects.toThrow('不是 WAV 文件')
  })
})
