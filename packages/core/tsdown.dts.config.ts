import { writeFileSync } from 'node:fs'
import { defineConfig } from 'tsdown'

const dtsEntry = (entry: string) => ({
  entry: [entry],
  outDir: 'dist',
  clean: false,
  dts: { dtsOnly: true },
  outputOptions: { entryFileNames: '[name].d.ts' },
})

const sdkDts = {
  ...dtsEntry('src/sdk.ts'),
  hooks: {
    'build:done'() {
      writeFileSync('dist/node.d.mts', "export * from './sdk'\n")
    },
  },
}

export default [
  defineConfig(sdkDts),
  defineConfig(dtsEntry('src/sdk-data.ts')),
  defineConfig(dtsEntry('src/sdk-log.ts')),
  defineConfig(dtsEntry('src/compile-config.ts')),
]
