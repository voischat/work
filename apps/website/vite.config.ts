import { mkdir, writeFile } from 'node:fs/promises'
import path, { resolve } from 'node:path'
import process from 'node:process'
import ViteYaml from '@modyfi/vite-plugin-yaml'
import Vue from '@vitejs/plugin-vue'
import { compatPlugin } from '@vois/vite-plugin-compat'
import { VueAmapResolver } from '@vuemap/unplugin-resolver'
import RadixVueResolver from 'radix-vue/resolver'
import UnoCSS from 'unocss/vite'
import Unused from 'unplugin-unused/vite'
import Components from 'unplugin-vue-components/vite'
import { defineConfig } from 'vite'
import mkcert from 'vite-plugin-mkcert'
import Layouts from 'vite-plugin-vue-layouts-next'
import VueRouter from 'vue-router/vite'

import { simcardMockPlugin } from './mock/simcard-mock'

const now = Date.now()

export default defineConfig(() => {
  const isDev = process.env.NODE_ENV !== 'production'
  const apiOrigin = process.env.WEILA_API_ORIGIN
    || process.env.WEILA_V2_PROXY
    || (isDev ? 'https://192.168.0.106' : 'https://api.voischat.cn')

  const proxy = {
    '/v1': {
      target: apiOrigin,
      timeout: 20 * 1000,
      changeOrigin: true,
      secure: false,
    },
    '/v2': {
      target: apiOrigin,
      timeout: 20 * 1000,
      changeOrigin: true,
      secure: false,
    },
    '/voischat': {
      target: apiOrigin,
      changeOrigin: true,
      secure: false,
      ws: true,
    },
  }

  const simcardMock = Boolean(process.env.WEILA_SIMCARD_MOCK)

  return {
    base: './',

    ...(simcardMock
      ? { cacheDir: 'node_modules/.vite-simcard-mock' }
      : {}),

    build: {
      rollupOptions: {
        input: {
          main: resolve(__dirname, 'index.html'),
        },
        output: {
          advancedChunks: {
            groups: [
              {
                test: '/node_modules\/browser-image-compression/',
                name: 'browser-image-compression',
              },
            ],
          },
        },
      },
    },

    resolve: {
      alias: {
        '~/': `${path.resolve(__dirname, 'src')}/`,
      },
      extensions: ['.ts', '.js'],
    },

    define: {
      'process.env': {},
      '__BUILD_TIME__': now,
    },

    optimizeDeps: {
      include: [
        '@vois/weila-sdk-core',
        'crypto-js',
        'write-excel-file/browser',
      ],
      exclude: [
        '@vois/weila-sdk-ui',
      ],
    },

    server: {
      cors: true,
      proxy,
    },

    preview: {
      proxy,
    },

    plugins: [
<<<<<<< HEAD
      compatPlugin({
        target: 'chrome70',
        polyfills: resolve(import.meta.dirname, 'src/compat/chrome70.ts'),
      }),
||||||| parent of c7ecc9d (test(simcard): add a dev mock and a browser flow for the renewal page)
      chrome70Polyfills(),
=======
      simcardMock && simcardMockPlugin(),

      chrome70Polyfills(),
>>>>>>> c7ecc9d (test(simcard): add a dev mock and a browser flow for the renewal page)

      ViteYaml(),

      UnoCSS(),

      VueRouter({
        extensions: ['.vue'],
        exclude: ['**/components/**'],
        caseSensitive: false,
      }),

      // https://github.com/antfu/unplugin-vue-components
      Components({
        extensions: ['vue', 'md'],
        include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
        dts: 'src/components.d.ts',
        resolvers: [
          RadixVueResolver(),
          VueAmapResolver(),
        ],
      }),

      Vue(),

      // https://vue-layouts.loicduong.dev
      Layouts({
        layoutsDirs: 'src/layout',
        defaultLayout: 'default',
      }),

      mkcert(),

      Unused({
        ignore: ['axios', 'ofetch'],
      }),

      {
        name: 'vite-plugin-build-info',
        async closeBundle() {
          const outDir = resolve(__dirname, 'dist')

          await mkdir(outDir, { recursive: true })
          return await writeFile(resolve(outDir, 'build-info.json'), JSON.stringify({
            timestamp: now,
          }, null, 2))
        },
      },
    ],
  }
})
