import path from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Configuration } from '@rspack/core'

const ROOT = path.dirname(fileURLToPath(import.meta.url))
const SRC = path.resolve(ROOT, 'src')

export default {
  mode: 'production',
  context: path.resolve(SRC, 'audio'),
  entry: {
    'player.worklet.iife': './player.worklet.ts',
    'recorder.worklet.iife': './recorder.worklet.ts',
  },
  output: {
    path: path.resolve(ROOT, 'dist/worklets'),
    filename: '[name].js',
  },
  resolve: {
    extensions: ['.ts', '.js'],
  },
  module: {
    rules: [
      {
        test: /\.ts$/,
        exclude: [/node_modules/, /\.worklet\.ts$/],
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
        test: /\.worklet\.ts$/,
        include: SRC,
        use: [
          {
            loader: 'builtin:swc-loader',
            options: {
              jsc: {
                parser: { syntax: 'typescript' },
                target: 'es2022',
              },
            },
          },
        ],
      },
      { test: /\.js$/, include: SRC, type: 'javascript/esm' },
    ],
  },
} satisfies Configuration
