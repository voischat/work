import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { playwright } from '@vitest/browser-playwright'
import UnoCSS from 'unocss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'

const dirname = path.dirname(fileURLToPath(import.meta.url))
const snapshotDir = process.env.VISUAL_SNAPSHOT_DIR ?? '__screenshots__'
const visualBaselines =
  process.env.VISUAL_BASELINES_FORCE === '1' ||
  existsSync(
    path.join(
      dirname,
      'testing',
      snapshotDir,
      'visual.behavior.spec.ts',
      `bubbles-light-chromium-${process.platform}.png`,
    ),
  )

export default defineConfig({
  define: {
    visualBaselines: JSON.stringify(visualBaselines),
  },
  resolve: {
    alias: {
      '@': path.join(dirname, './src'),
    },
  },
  test: {
    globals: true,
    projects: [
      {
        plugins: [vue()],
        test: {
          name: 'dom',
          environment: 'jsdom',
          include: ['src/**/*.spec.ts'],
        },
      },
      {
        plugins: [vue(), UnoCSS()],
        resolve: {
          alias: [
            {
              find: /^vue$/,
              replacement: path.join(dirname, 'node_modules/vue/dist/vue.esm-bundler.js'),
            },
          ],
        },
        optimizeDeps: {
          include: ['ali-oss', 'floating-vue'],
        },
        test: {
          name: 'browser',
          include: ['testing/**/*.spec.ts'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [
              {
                browser: 'chromium',
                viewport: { width: 1440, height: 900 },
              },
            ],
            expect: {
              toMatchScreenshot: {
                screenshotDirectory: '__screenshots__',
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
