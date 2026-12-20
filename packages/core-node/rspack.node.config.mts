import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Configuration } from '@rspack/core'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const SRC = path.resolve(ROOT, 'src')
const require = createRequire(import.meta.url)
const LONG_UMD = require.resolve('long')

export default {
  mode: 'development',
  target: 'node',
  context: SRC,
  devtool: false,
  stats: { children: true, errorDetails: true },
  entry: {
    node: { import: './sdk.ts', library: { type: 'module' } },
  },
  output: {
    path: path.resolve(ROOT, 'dist'),
    filename: 'node.mjs',
    module: true,
    globalObject: 'globalThis',
  },
  resolve: {
    extensions: ['.ts', '...'],
    alias: {
      // Why: long ships ESM and UMD builds; aliasing to one file keeps a single
      // Long class in the bundle and lets protobufjs's require("long") see it.
      long: LONG_UMD,
    },
  },
  externals: { 'ali-oss': 'ali-oss' },
  externalsType: 'import',
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: /node_modules/,
        use: [
          {
            loader: 'builtin:swc-loader',
            options: {
              jsc: {
                parser: { syntax: 'typescript', decorators: true },
                target: 'es2019',
                transform: { legacyDecorator: true, decoratorMetadata: false },
              },
            },
          },
        ],
      },
      { test: /\.js$/, include: SRC, type: 'javascript/esm' },
      { test: /\.(wav|wasm)$/, type: 'asset/inline' },
    ],
  },
} satisfies Configuration
