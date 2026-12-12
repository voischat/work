import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const root = path.dirname(fileURLToPath(import.meta.url))

const wasmAsAssetUrl = {
  name: 'wasm-as-asset-url',
  enforce: 'pre' as const,
  load(id: string) {
    const file = id.split('?')[0]

    return file.endsWith('.wasm')
      ? `export default ${JSON.stringify(`/${path.relative(root, file)}`)}`
      : undefined
  },
}

const workletAsBlobUrl = {
  name: 'worklet-as-blob-url',
  enforce: 'pre' as const,
  load(id: string) {
    const file = id.split('?')[0]

    return file.endsWith('.worklet.js')
      ? `export default ${JSON.stringify(`blob:${path.basename(file)}`)}`
      : undefined
  },
}

export default defineConfig({
  plugins: [workletAsBlobUrl, wasmAsAssetUrl],
  test: {
    globals: true,
    environment: 'node',
    include: ['tests/headless/**/*.spec.ts'],
    fileParallelism: false,
  },
})
