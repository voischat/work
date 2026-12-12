import ViteYaml from '@modyfi/vite-plugin-yaml'
import Vue from '@vitejs/plugin-vue'
import { VueAmapResolver } from '@vuemap/unplugin-resolver'
import UnoCSS from 'unocss/vite'
import Components from 'unplugin-vue-components/vite'

export function sharedVitePlugins() {
  return [
    Components({
      extensions: ['vue', 'md'],
      include: [/\.vue$/, /\.vue\?vue/, /\.md$/],
      dts: 'src/components.d.ts',
      resolvers: [
        VueAmapResolver(),
      ],
    }),
    Vue(),
    ViteYaml(),
    UnoCSS(),
  ]
}
