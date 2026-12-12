import { readFileSync } from 'node:fs'
import antfu from '@antfu/eslint-config'
import vueI18n from '@intlify/eslint-plugin-vue-i18n'
import pluginQuery from '@tanstack/eslint-plugin-query'
import { createSimplePlugin } from 'eslint-factory'
import compat from 'eslint-plugin-compat'
import { createAutoInsert } from 'eslint-plugin-unimport'
import noComments from './packages/oxlint-config/src/no-comments.ts'
import noRefRule from './packages/oxlint-config/src/no-ref.ts'

const chrome70Polyfills = JSON.parse(
  readFileSync(new URL('./apps/website/src/compat/polyfills.json', import.meta.url), 'utf8'),
)

const ignores = [
  '**/assets/**',
  '**/public/**',
  // The SDK packages run on Oxlint/Oxfmt (see oxlint.config.ts).
  'packages/**',
  // The SDK playground keeps the SDK code style and runs on Oxlint too.
  'apps/playground-vue3/**',
  // Agent-runtime scripts: they execute inside ego-browser's embedded Node
  // runtime (top-level await, injected CFG global, console output), not the app.
  '.claude/skills/**/*.ts',
]

export default antfu(
  {
    formatters: false,
    unocss: false,
    vue: true,
    pnpm: true,
    typescript: true,
    ignores,
  },
  pluginQuery.configs['flat/recommended'],
  // NOTE: disable temporarily
  vueI18n.configs['flat/recommended'].map((i) => ({
    ...i,
    ignores: ['**/webview/**', '**/network/**', '**/*.md', '**/*.md/**'],
  })),
  {
    // A debug-inspection helper: console output is the utility's entire job.
    files: ['apps/website/src/utils/inspect.ts'],
    rules: {
      'no-console': 'off',
    },
  },
  {
    files: ['apps/website/**/*.vue'],
    rules: {
      '@intlify/vue-i18n/no-raw-text': [
        'warn',
        {
          // Punctuation, separators and the country-code prefix carry no words to translate.
          ignorePattern: '^[^\\p{L}]+$',
          // Legal footer text is the same in every locale.
          ignoreText: ['Copyright © 2025-2026 Voistech All Rights Reserved.', '粤ICP备05000494号'],
        },
      ],
    },
  },
  // The visual-test gallery is fixture content with demo labels, not UI copy.
  // Cannot fold this into the vueI18n map's ignores: an object without files
  // plus ignores acts as a global ignore and unregisters the plugin.
  {
    files: ['**/testing/**/*.vue'],
    rules: {
      '@intlify/vue-i18n/no-raw-text': 'off',
    },
  },
  {
    settings: {
      'vue-i18n': {
        localeDir: './apps/website/locales/*.{json,json5,yaml,yml}', // extens
        messageSyntaxVersion: '^10.0.7',
      },
    },
  },
  createAutoInsert({
    imports: [
      {
        from: 'vue',
        name: 'shallowRef',
      },
      {
        from: 'vue',
        name: 'ref',
        as: 'deepRef',
      },
    ],
    ignores: ['**/webview/**'],
  }),
  {
    files: ['apps/website/**/*.{js,ts,vue}'],
    ignores: ['**/*.md', '**/*.md/**'],
    plugins: { 'no-comments': noComments },
    rules: { 'no-comments/no-comments': 'error' },
  },
  {
    files: ['apps/website/**/*.{js,ts,vue}'],
    ignores: ['**/*.md', '**/*.md/**'],
    plugins: { compat },
    settings: {
      browsers: ['chrome 70'],
      lintAllEsApis: true,
      polyfills: [
        ...chrome70Polyfills.polyfilled,
        ...Object.keys(chrome70Polyfills.accepted ?? {}),
      ],
    },
    rules: { 'compat/compat': 'error' },
  },
  createSimplePlugin({
    name: 'no-ref',
    exclude: ['**/*.md', '**/*.md/**'],
    create: noRefRule.create,
    ignores,
  }),
)
