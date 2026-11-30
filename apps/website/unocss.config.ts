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

const pxScale = Object.fromEntries(
  Array.from({ length: 401 }, (_, index) => {
    const step = index / 2
    return [
      String(step),
      `${step * 4}px`,
    ]
  }),
)

const containers = {
  'xs': '320px',
  'sm': '384px',
  'md': '448px',
  'lg': '512px',
  'xl': '576px',
  '2xl': '672px',
  '3xl': '768px',
  '4xl': '896px',
  '5xl': '1024px',
  '6xl': '1152px',
  '7xl': '1280px',
  'prose': '65ch',
}

export default defineConfig({
  theme: {
    spacing: pxScale,
    width: {
      ...pxScale,
      ...containers,
    },
    height: pxScale,
    minWidth: pxScale,
    minHeight: pxScale,
    maxWidth: {
      ...pxScale,
      ...containers,
    },
    maxHeight: pxScale,
    lineHeight: pxScale,
    fontSize: {
      'xs': ['12px', '20px'],
      'sm': ['14px', '22px'],
      'base': ['16px', '24px'],
      'lg': ['18px', '26px'],
      'xl': ['20px', '28px'],
      '2xl': ['24px', '32px'],
      '3xl': ['30px', '38px'],
      '4xl': ['36px', '44px'],
      '5xl': ['48px', '56px'],
      '6xl': ['60px', '68px'],
    },
    borderRadius: {
      none: '0',
      sm: '2px',
      DEFAULT: '4px',
      md: '4px',
      lg: '8px',
      xl: '12px',
      full: '9999px',
    },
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
    ['mobile-tabbar', 'hidden max-md:grid max-md:grid-cols-3 max-md:min-h-14 max-md:pb-[env(safe-area-inset-bottom)] max-md:bg-[var(--ui-color-bg-1)] max-md:border-t max-md:border-[var(--ui-color-border-2)]'],
    ['mobile-tabbar-item', 'flex flex-col gap-0.5 items-center justify-center min-h-13 text-xs no-underline'],
    ['mobile-tabbar-icon', 'text-xl'],
    ['table-toolbar', 'flex gap-2 items-center w-full max-md:flex-col max-md:items-stretch'],
    ['table-toolbar-actions', 'flex flex-none gap-2 max-md:w-full max-md:[&>*]:flex-1 max-md:[&_.ui-btn]:w-full'],
    ['table-toolbar-search', 'flex-1 min-w-0 max-md:flex-none max-md:w-full max-md:h-9'],
    ['table-actions-desktop', 'block max-md:hidden'],
    ['table-actions-mobile', 'hidden max-md:flex max-md:flex-wrap max-md:gap-2'],
    ['section-index', 'grid grid-cols-2 gap-3 max-w-160'],
    ['section-index-card', 'flex flex-col gap-3 items-start min-h-28 p-4 text-[var(--ui-color-text-1)] no-underline bg-[var(--ui-color-bg-2)] border border-[var(--ui-color-border-2)] rounded-md transition-colors duration-200 hover:bg-[var(--ui-color-fill-1)] hover:border-[var(--ui-color-border-3)] active:border-primary focus-visible:outline-2 focus-visible:outline-primary focus-visible:outline-offset-1'],
    ['section-index-icon', 'text-primary text-3xl leading-none'],
    ['section-index-label', 'text-sm font-medium leading-6'],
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
