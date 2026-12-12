import type { Browser } from '@e2e-dev/web'
import { describe, test } from '@e2e-dev/web'
import { expect } from 'e2e'

describe('theme', { session: 'qa' }, () => {
  const toDark = '切换到深色模式'
  const toLight = '切换到浅色模式'
  const storedTheme = (browser: Browser) => browser.evaluate(() => localStorage.getItem('theme'))
  const resolvedDark = (browser: Browser) => browser.evaluate(() => document.documentElement.classList.contains('dark'))

  test('switches to dark and keeps it after a reload', async ({ app, screen, browser }) => {
    await browser.emulateMedia({ colorScheme: 'light' })
    await app.open('/#/home')
    const toggle = screen.getByRole('button', toDark)
    await toggle.waitFor()

    await toggle.tap()
    await screen.getByRole('button', toLight).waitFor()
    await browser.reload()

    await expect(screen.getByRole('button', toLight)).toBeVisible()
    await expect.poll(() => resolvedDark(browser)).toBe(true)
    await expect.poll(() => storedTheme(browser)).toBe('dark')
  })

  test('returns to the system preference on the second toggle', async ({ app, screen, browser }) => {
    await browser.emulateMedia({ colorScheme: 'dark' })
    await browser.addInitScript(() => localStorage.setItem('theme', 'light'))
    await app.open('/#/home')
    const toggle = screen.getByRole('button', toDark)
    await toggle.waitFor()

    await toggle.tap()

    await expect(screen.getByRole('button', toLight)).toBeVisible()
    await expect.poll(() => storedTheme(browser)).toBe(null)
    await expect.poll(() => resolvedDark(browser)).toBe(true)
  })

  test('follows prefers-color-scheme when nothing is stored', async ({ app, screen, browser }) => {
    await browser.emulateMedia({ colorScheme: 'dark' })
    await app.open('/#/home')

    await expect(screen.getByRole('button', toLight)).toBeVisible()
    await expect.poll(() => resolvedDark(browser)).toBe(true)
    await expect.poll(() => storedTheme(browser)).toBe(null)
  })

  test('keeps the override when the system preference changes', async ({ app, screen, browser }) => {
    await browser.emulateMedia({ colorScheme: 'dark' })
    await browser.addInitScript(() => localStorage.setItem('theme', 'light'))
    await app.open('/#/home')
    const toggle = screen.getByRole('button', toDark)
    await toggle.waitFor()

    await browser.emulateMedia({ colorScheme: 'light' })

    await expect(toggle).toBeVisible()
    await expect.poll(() => resolvedDark(browser)).toBe(false)
    await expect.poll(() => storedTheme(browser)).toBe('light')
  })
})
