import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { type Configuration } from '@rspack/core'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const SRC = path.resolve(ROOT, 'src')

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
      audio: path.resolve(SRC, 'audio'),
      db: path.resolve(SRC, 'database'),
      fsm: path.resolve(SRC, 'fsm'),
      log: path.resolve(SRC, 'log'),
      main: path.resolve(SRC, 'main'),
      proto: path.resolve(SRC, 'proto'),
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
      {
        test: /\.worklet\.js$/,
        include: SRC,
        type: 'javascript/esm',
        use: [{ loader: path.resolve(ROOT, 'worklet-inline-loader.ts') }],
      },
      { test: /\.js$/, include: SRC, type: 'javascript/esm' },
      { test: /\.(wav|wasm)$/, type: 'asset/inline' },
    ],
  },
} satisfies Configuration
