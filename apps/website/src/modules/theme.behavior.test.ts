// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'

type ThemeModule = typeof import('./theme')

let theme: ThemeModule

let systemDark = false
const mediaListeners: Array<(event: { matches: boolean }) => void> = []

function stubMatchMedia(query: string) {
  return {
    get matches() {
      return systemDark
    },
    media: query,
    onchange: null,
    addEventListener(_type: string, listener: (event: { matches: boolean }) => void) {
      mediaListeners.push(listener)
    },
    removeEventListener(_type: string, listener: (event: { matches: boolean }) => void) {
      const index = mediaListeners.indexOf(listener)
      if (index >= 0)
        mediaListeners.splice(index, 1)
    },
  }
}

function setSystemDark(dark: boolean) {
  systemDark = dark
  for (const listener of [...mediaListeners])
    listener({ matches: dark })
}

function installCtx(): Parameters<ThemeModule['install']>[0] {
  return {} as Parameters<ThemeModule['install']>[0]
}

beforeAll(async () => {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    value: stubMatchMedia,
  })
  theme = await import('./theme')
  theme.install(installCtx())
})

beforeEach(async () => {
  setSystemDark(false)
  localStorage.clear()
  document.documentElement.className = ''
  theme.useTheme().override.value = null
  await nextTick()
  expect(localStorage.getItem('theme')).toBeNull()
  expect(document.documentElement.classList.contains('dark')).toBe(false)
})

describe('theme module', () => {
  it('follows the light system theme with nothing stored, and one toggle stores dark', async () => {
    const { resolved, toggle } = theme.useTheme()

    expect(resolved.value).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    toggle()
    await nextTick()

    expect(localStorage.getItem('theme')).toBe('dark')
    expect(resolved.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    toggle()
    await nextTick()

    expect(localStorage.getItem('theme')).toBeNull()
    expect(resolved.value).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })

  it('keeps a stored light theme when the OS flips to dark, and follows the OS with nothing stored', async () => {
    const { override, resolved } = theme.useTheme()

    override.value = 'light'
    await nextTick()

    setSystemDark(true)
    await nextTick()

    expect(localStorage.getItem('theme')).toBe('light')
    expect(resolved.value).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    override.value = null
    await nextTick()

    expect(resolved.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('keeps a stored dark theme through OS flips in both directions', async () => {
    const { override, resolved } = theme.useTheme()

    override.value = 'dark'
    await nextTick()

    setSystemDark(true)
    await nextTick()
    expect(localStorage.getItem('theme')).toBe('dark')
    expect(resolved.value).toBe('dark')

    setSystemDark(false)
    await nextTick()

    expect(localStorage.getItem('theme')).toBe('dark')
    expect(resolved.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('does not remove a stored dark theme once the OS later matches it', async () => {
    const { override, resolved } = theme.useTheme()

    override.value = 'dark'
    await nextTick()

    setSystemDark(true)
    await nextTick()

    expect(localStorage.getItem('theme')).toBe('dark')
    expect(resolved.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })

  it('stores light on the first click of a one-click miss, and drops the override when the target matches the system', async () => {
    const { resolved, toggle } = theme.useTheme()

    setSystemDark(true)
    await nextTick()

    expect(resolved.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)

    toggle()
    await nextTick()

    expect(localStorage.getItem('theme')).toBe('light')
    expect(resolved.value).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)

    toggle()
    await nextTick()

    expect(localStorage.getItem('theme')).toBeNull()
    expect(resolved.value).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
})
