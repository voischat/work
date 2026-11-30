import {
  defineConfig,
  presetAttributify,
  presetIcons,
  presetTypography,
  presetWebFonts,
  presetWind3,
  transformerDirectives,
  transformerVariantGroup,
} from 'unocss'
import { presetExtra } from 'unocss-preset-extra'
import { controlShortcuts } from './unocss/shortcuts/controls'
import { displayShortcuts } from './unocss/shortcuts/display'
import { navigationShortcuts } from './unocss/shortcuts/navigation'
import { overlayShortcuts } from './unocss/shortcuts/overlay'

export default defineConfig({
  theme: {
    colors: {
      primary: {
        DEFAULT: '#165DFF',
        100: '#d0dfff',
        200: '#a2beff',
        300: '#739eff',
        400: '#457dff',
        500: '#165dff',
        600: '#124acc',
        700: '#0d3899',
        800: '#092566',
        900: '#041333',
      },
    },
  },
  shortcuts: [
    ['list-btn', 'hover:bg-op100 hover:bg-gray-200 dark:hover:bg-#343435 w-full rounded px4 py2 text-start leading-loose bg-op75 transition-all duration-80 active:color-primary visited:color-primary flex items-center gap-2'],
    ['bg-base', 'bg-white dark:bg-dark'],
    ['text-base', 'text-gray-800 dark:text-white'],
    ['position-center', 'position-x-center top-50% translate-y--50%'],
    ['position-x-center', 'left-50% translate-x--50%'],
    ['mobile-tabbar', 'hidden max-md:grid max-md:grid-cols-3 max-md:min-h-[56px] max-md:pb-[env(safe-area-inset-bottom)] max-md:bg-[var(--ui-color-bg-1)] max-md:border-t max-md:border-[var(--ui-color-border-2)]'],
    ['mobile-tabbar-item', 'flex flex-col gap-[2px] items-center justify-center min-h-[52px] text-[11px] no-underline'],
    ['mobile-tabbar-icon', 'text-[20px]'],
    ['table-toolbar', 'flex gap-[8px] items-center w-full max-md:flex-col max-md:items-stretch'],
    ['table-toolbar-actions', 'flex flex-none gap-[8px] max-md:w-full max-md:[&>*]:flex-1 max-md:[&_.ui-btn]:w-full'],
    ['table-toolbar-search', 'flex-1 min-w-0 max-md:flex-none max-md:w-full max-md:h-[36px]'],
    ['table-actions-desktop', 'block max-md:hidden'],
    ['table-actions-mobile', 'hidden max-md:flex max-md:flex-wrap max-md:gap-[8px]'],
    ['section-index', 'grid grid-cols-2 gap-[12px] max-w-[640px]'],
    ['section-index-card', 'flex flex-col gap-[12px] items-start min-h-[108px] p-[16px] text-[var(--ui-color-text-1)] no-underline bg-[var(--ui-color-bg-2)] border border-[var(--ui-color-border-2)] rounded-[var(--ui-radius-md)] transition-colors duration-200 hover:bg-[var(--ui-color-fill-1)] hover:border-[var(--ui-color-border-3)] active:border-primary focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-1'],
    ['section-index-icon', 'text-primary text-[28px] leading-none'],
    ['section-index-label', 'text-[15px] font-medium leading-[22px]'],
    ...displayShortcuts,
    ...controlShortcuts,
    ...overlayShortcuts,
    ...navigationShortcuts,
  ],
  presets: [
    presetWind3(),
    presetAttributify({ }),
    presetIcons({
      scale: 1.2,
    }),
    presetWebFonts({
      fonts: {
        sans: 'DM Sans',
        serif: 'DM Serif Display',
        mono: 'DM Mono',
      },
    }),
    presetTypography({
      cssExtend:
      {
        'h1,h2,h3,h4,h5,h6': {
          color: 'orange',
        },
        'blockquote': {
          color: '#bbb',
        },
      },
    }),
    presetExtra(),
  ],
  transformers: [
    transformerVariantGroup(),
    transformerDirectives(),
  ],
})
