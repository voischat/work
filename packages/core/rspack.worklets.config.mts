import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Configuration } from '@rspack/core'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const SRC = path.resolve(ROOT, 'src')

export default {
  mode: 'production',
  context: path.resolve(SRC, 'audio'),
  entry: {
    'player.worklet.iife': './player.worklet.js',
    'recorder.worklet.iife': './recorder.worklet.js',
  },
  output: {
    path: path.resolve(ROOT, 'dist/worklets'),
    filename: '[name].js',
  },
  resolve: {
    extensions: ['.ts', '.js'],
    alias: {
      audio: path.resolve(SRC, 'audio'),
      db: path.resolve(SRC, 'database'),
      fsm: path.resolve(SRC, 'fsm'),
      log: path.resolve(SRC, 'log'),
      main: path.resolve(SRC, 'main'),
      proto: path.resolve(SRC, 'proto'),
    },
  },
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
    ],
  },
} satisfies Configuration
