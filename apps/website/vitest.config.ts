import { existsSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'

import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

import { sharedVitePlugins } from './vite.plugins'

const visualBaselines = existsSync(join(import.meta.dirname, 'testing/__screenshots__/ui-visual.behavior.test.ts', `gallery-light-chromium-${process.platform}.png`))

export default defineConfig({
  define: {
    __VISUAL_BASELINES__: JSON.stringify(visualBaselines),
  },
  plugins: sharedVitePlugins(),
  resolve: {
    alias: {
      '~/': `${join(import.meta.dirname, 'src')}/`,
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'dom',
          include: [
            'src/**/*.behavior.test.ts',
            'src/**/*.property.test.ts',
            'src/**/*.functional.test.ts',
          ],
        },
      },
      {
        extends: true,
        test: {
          name: 'browser',
          setupFiles: ['testing/setup.ts'],
          include: ['testing/**/*.behavior.test.ts'],
          browser: {
            enabled: true,
            provider: playwright(),
            instances: [
              {
                browser: 'chromium',
                viewport: { width: 1440, height: 900 },
              },
            ],
            screenshotDirectory: '__screenshots__',
            expect: {
              toMatchScreenshot: {
                comparatorName: 'pixelmatch',
                comparatorOptions: {
                  threshold: 0.03,
                  allowedMismatchedPixelRatio: 0.02,
                },
              },
            },
          },
        },
      },
    ],
  },
})
