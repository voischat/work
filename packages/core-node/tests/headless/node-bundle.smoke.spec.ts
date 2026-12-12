import 'fake-indexeddb/auto'
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const NODE_BUNDLE = join(ROOT, 'dist/node.mjs')

const conditional = existsSync(NODE_BUNDLE) ? describe : describe.skip

conditional('the Node bundle composes a working core', () => {
  it('resolves weila_init from dist/node.mjs', async () => {
    const sdk = await import(NODE_BUNDLE)
    const host = await sdk.createNodeCoreHost()

    await expect(host.core.weila_init()).resolves.toBe(true)
    await expect(host.core.weila_logout()).resolves.toBe(true)
  })
})
