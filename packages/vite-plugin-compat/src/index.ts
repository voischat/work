import type { HtmlTagDescriptor, Plugin, UserConfig } from 'vite'
import { rolldown } from 'rolldown'

export interface CompatPluginOptions {
  target: string
  cssTarget?: string
  polyfills?: string
}

export type CompatPlugin = Omit<Plugin, 'config' | 'transformIndexHtml'> & {
  config: () => UserConfig
  transformIndexHtml: {
    order: 'pre'
    handler: (html: string) => Promise<{ html: string; tags: HtmlTagDescriptor[] }>
  }
}

const virtualEntry = 'virtual:compat-polyfills'
const virtualEntryId = `\0${virtualEntry}`

export function compatPlugin(options: CompatPluginOptions): CompatPlugin {
  const cssTarget = options.cssTarget ?? options.target
  let polyfillScript: Promise<string> | undefined

  async function buildPolyfillScript(source: string): Promise<string> {
    const bundle = await rolldown({
      input: virtualEntry,
      transform: { target: options.target },
      plugins: [
        {
          name: 'compat-polyfills-entry',
          resolveId(id) {
            return id === virtualEntry ? virtualEntryId : undefined
          },
          load(id) {
            return id === virtualEntryId ? `import ${JSON.stringify(source)}` : undefined
          },
        },
      ],
    })

    try {
      const { output } = await bundle.generate({
        format: 'iife',
        minify: true,
      })
      const code = output
        .filter((item) => item.type === 'chunk')
        .map((item) => item.code)
        .join('\n')

      return code.replace(/<\/script/gi, '<\\/script')
    } finally {
      await bundle.close()
    }
  }

  function inlinePolyfills(source: string): Promise<string> {
    polyfillScript ??= buildPolyfillScript(source)
    return polyfillScript
  }

  async function polyfillTags(): Promise<HtmlTagDescriptor[]> {
    if (!options.polyfills) return []

    return [
      {
        tag: 'script',
        children: await inlinePolyfills(options.polyfills),
        injectTo: 'head-prepend',
      },
    ]
  }

  return {
    name: 'compat',
    config() {
      return {
        build: {
          target: options.target,
          cssTarget,
        },
      }
    },
    transformIndexHtml: {
      order: 'pre',
      async handler(html) {
        return {
          html,
          tags: await polyfillTags(),
        }
      },
    },
  }
}
