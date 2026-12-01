import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path, { resolve } from 'node:path'
import process from 'node:process'
import ViteYaml from '@modyfi/vite-plugin-yaml'
import Vue from '@vitejs/plugin-vue'
import { VueAmapResolver } from '@vuemap/unplugin-resolver'
import RadixVueResolver from 'radix-vue/resolver'
import UnoCSS from 'unocss/vite'
import Unused from 'unplugin-unused/vite'
import Components from 'unplugin-vue-components/vite'
import VueRouter from 'unplugin-vue-router/vite'
import { defineConfig, transformWithEsbuild } from 'vite'
import mkcert from 'vite-plugin-mkcert'

import Layouts from 'vite-plugin-vue-layouts'

const now = Date.now()

function chrome70Polyfills() {
  return {
    name: 'chrome70-polyfills',
    transformIndexHtml: {
      order: 'pre' as const,
      async handler(html: string) {
        const source = await readFile(resolve(import.meta.dirname, 'src/compat/chrome70.ts'), 'utf8')
        const { code } = await transformWithEsbuild(source, 'chrome70.ts', {
          loader: 'ts',
          target: 'chrome70',
          format: 'iife',
          minify: true,
        })
        const inline = `<script>${code.replace(/<\/script/gi, '<\\/script')}</script>`
        return html.replace(
          '<script type="module" src="/src/main.ts"></script>',
          () => `${inline}\n    <script type="module" src="/src/main.ts"></script>`,
        )
      },
    },
  }
}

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

  return {
    base: './',

    build: {
      target: 'chrome70',
      cssTarget: 'chrome70',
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
      chrome70Polyfills(),

      ViteYaml(),

      UnoCSS(),

      // https://github.com/JohnCampionJr/vite-plugin-vue-layouts
      Layouts({
        layoutsDirs: 'src/layout',
        defaultLayout: 'default',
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

      VueRouter({
        extensions: ['.vue'],
        exclude: ['**/components/**'],
      }),

      Vue(),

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
