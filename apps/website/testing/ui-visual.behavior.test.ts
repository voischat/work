import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'

import { loadLanguageAsync } from '~/modules/i18n'
import VisualGallery from './VisualGallery.vue'

import '@unocss/reset/tailwind.css'
import 'virtual:uno.css'
import '~/styles/tokens.css'
import '~/assets/style/global.less'
import '~/styles/main.css'

declare const __VISUAL_BASELINES__: boolean

describe.skipIf(!__VISUAL_BASELINES__)('ui visual gallery', () => {
  beforeEach(async () => {
    await loadLanguageAsync('zh-CN')
  })

  afterEach(async () => {
    await cleanup()
    document.documentElement.classList.remove('dark')
  })

  it('renders the light theme', async () => {
    const screen = await render(VisualGallery)

    await expect.element(screen.getByText('主操作')).toBeVisible()
    await expect(screen.locator).toMatchScreenshot('gallery-light')
  })

  it('renders the dark theme', async () => {
    document.documentElement.classList.add('dark')
    const screen = await render(VisualGallery)

    await expect.element(screen.getByText('主操作')).toBeVisible()
    await expect(screen.locator).toMatchScreenshot('gallery-dark')
  })
})
