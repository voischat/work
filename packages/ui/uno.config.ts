import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, presetIcons, presetWind3 } from 'unocss'

const configDir = dirname(fileURLToPath(import.meta.url))
const tokensCss = readFileSync(resolve(configDir, 'src/style.css'), 'utf8')

type ColorTree = { [key: string]: string | ColorTree }

const wlColors: ColorTree = {}
const insertColor = (name: string) => {
  if (name === 'shadow-popover') return
  const value = `var(--wl-${name})`
  const segments = name.split('-')
  let node = wlColors
  segments.forEach((segment, index) => {
    const slot = node[segment]
    if (index === segments.length - 1) {
      if (typeof slot === 'object') slot.DEFAULT = value
      else node[segment] = value
    } else if (typeof slot === 'object') {
      node = slot
    } else {
      const next: ColorTree = slot === undefined ? {} : { DEFAULT: slot }
      node[segment] = next
      node = next
    }
  })
}

for (const [, name] of tokensCss.matchAll(/--wl-([\w-]+):/g)) insertColor(name)

export default defineConfig({
  theme: {
    colors: {
      wl: wlColors,
    },
  },
  presets: [
    presetIcons({
      collections: {
        carbon: () => import('@iconify-json/carbon/icons.json', { with: { type: 'json' } }),
      },
    }),
    presetWind3(),
  ],
})
