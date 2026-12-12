import { createRequire } from 'node:module'
import { transformAsync } from '@babel/core'
import { babelOptions } from './scripts/babel-options.mjs'
import { defineConfig } from 'vitest/config'

const solidEntry = createRequire(import.meta.url).resolve('solid-js/dist/solid.js')

const solidBabel = {
  name: 'solid-babel',
  enforce: 'pre' as const,
  async transform(code: string, id: string) {
    const file = id.split('?')[0] ?? ''

    if (!/\.(ts|tsx)$/.test(file) || file.includes('node_modules')) return null

    const result = await transformAsync(code, { ...babelOptions, filename: file })

    if (!result?.code) return null

    return { code: result.code, map: result.map ?? null }
  },
}

export default defineConfig({
  plugins: [solidBabel],
  resolve: {
    alias: [
      { find: /^solid-js$/, replacement: solidEntry },
      { find: /^solid-js\/dist\/solid\.js$/, replacement: solidEntry },
    ],
  },
  test: {
    environment: 'node',
    fileParallelism: false,
    include: ['tests/**/*.spec.ts', 'tests/**/*.spec.tsx'],
    execArgv: ['--conditions=browser', '--experimental-ffi'],
  },
})
