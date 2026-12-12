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

export default defineConfig({
  plugins: [wasmAsAssetUrl],
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.spec.ts'],
  },
})
