// verify.ts — prove dark-mode coverage in weila-work-web by driving the real
// console through ego-browser at 390x844: every route in ROUTES is visited in
// light and dark (localStorage.theme + reload, never OS state), asserting the
// <html> class, a real --ui-color-bg-1 flip between themes, no horizontal
// overflow, and screenshots for eyeballing; then opens the member edit modal
// in dark. Complements the static gate (apps/website check-dark-theme.ts),
// which sees code while this sees paint.
//
// The shell wrapper (../verify-dark-mode.sh) pipes a JS bootstrap that sets
// globalThis.CFG and imports this module; see it for usage and evidence paths.

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import * as driver from '../../lib/ego-driver.ts'
import type { EgoTask } from '../../lib/ego-driver.ts'

interface VerifyDarkConfig {
  base: string
  outDir: string
  account: string
  password: string
}

interface ThemeProbe {
  dark: boolean
  bg1: string
  scrollWidth: number
  innerWidth: number
  hash: string
  offThemeSurfaces: string[]
}

declare const CFG: VerifyDarkConfig
declare const taskSpace: (name: string) => EgoTask

const ROUTES: Array<{ hash: string, label: string }> = [
  { hash: '#/home', label: 'home' },
  { hash: '#/contact', label: 'contact' },
  { hash: '#/contact/member', label: 'contact-member' },
  { hash: '#/workbench', label: 'workbench' },
  { hash: '#/workbench/message', label: 'workbench-message' },
  { hash: '#/workbench/simcard', label: 'workbench-simcard' },
  { hash: '#/workbench/realtime-location', label: 'workbench-realtime-location' },
  { hash: '#/workbench/user-track', label: 'workbench-user-track' },
  { hash: '#/workbench/application', label: 'workbench-application' },
]

const THEMES = ['light', 'dark'] as const
const EMULATION = { width: 390, height: 844, deviceScaleFactor: 2, mobile: true }

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

const shotsDir = join(CFG.outDir, '.e2e-shots')
mkdirSync(shotsDir, { recursive: true })
const lines: string[] = []
const note = (line: string): void => {
  lines.push(line)
  console.log(line)
}
const failures = (): number => lines.filter((l) => l.startsWith('FAIL')).length

const task = await taskSpace(`weila-dark-${Math.floor(Date.now() / 1000)}`)
const page = task.page('p1')

// Navigate to `hash`, pin the theme in localStorage, reload, and let the SPA
// settle. useLocalStorage only reacts to cross-tab storage events, so the
// class flip needs the reload; OS prefers-color-scheme never takes part.
// The surface scan flags paint that ignores the theme: visible surfaces whose
// background or border stays light in dark mode or near-black in light mode.
// Accepted constants: AMap canvas and its switcher keep tile contrast,
// tooltips are dark in both themes, media elements paint their own content.
const load = (theme: 'light' | 'dark', hash: string): Promise<ThemeProbe> =>
  page.goto(`${CFG.base}/${hash}`, { timeout: 30000 }).then(async () => {
    await page.evaluate((t) => localStorage.setItem('theme', t), theme)
    await page.reload({ timeout: 30000 })
    await page.waitForTimeout(2500)
    return await page.evaluate<ThemeProbe>((expected) => {
      const lum = (r: number, g: number, b: number) => 0.299 * r + 0.587 * g + 0.114 * b
      const parse = (s: string) => {
        const m = s.match(/rgba?\((\d+), (\d+), (\d+)(?:,\s*([\d.]+))?\)/)
        return m
          ? { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] }
          : null
      }
      const MEDIA = new Set(['VIDEO', 'CANVAS', 'IMG', 'IFRAME', 'SVG'])
      const offThemeSurfaces: string[] = []
      for (const el of document.querySelectorAll<HTMLElement>('*')) {
        if (MEDIA.has(el.tagName) || el.closest('[class*="amap"], .map-type-switcher, .ui-tooltip'))
          continue
        const rect = el.getBoundingClientRect()
        if (rect.width <= 24 || rect.height <= 12)
          continue
        const cs = getComputedStyle(el)
        const border = parse(cs.borderTopColor)
        if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== 'none' && border && border.a > 0.3) {
          const wrongSide = expected === 'dark' ? lum(border.r, border.g, border.b) > 120 : lum(border.r, border.g, border.b) < 60
          if (wrongSide) offThemeSurfaces.push(`${el.tagName}.${String(el.className).slice(0, 50)} border ${cs.borderTopColor}`)
        }
        const bg = parse(cs.backgroundColor)
        if (bg && bg.a > 0.6) {
          const wrongSide = expected === 'dark' ? lum(bg.r, bg.g, bg.b) > 150 : lum(bg.r, bg.g, bg.b) < 60
          if (wrongSide) offThemeSurfaces.push(`${el.tagName}.${String(el.className).slice(0, 50)} bg ${cs.backgroundColor}`)
        }
      }
      return {
        dark: document.documentElement.classList.contains('dark'),
        bg1: getComputedStyle(document.documentElement).getPropertyValue('--ui-color-bg-1').trim(),
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        hash: location.hash,
        offThemeSurfaces: offThemeSurfaces.slice(0, 6),
      }
    }, theme)
  })

const closeModals = (): Promise<void> =>
  page.evaluate(() => {
    [...document.querySelectorAll('.ui-modal .ui-modal-close')]
      .filter((b) => b.offsetParent !== null)
      .forEach((b) => b.click())
  })

let fatal: string | null = null
try {
  let landed: string
  try {
    landed = await driver.ensureLogin(page, CFG.base, CFG.account, CFG.password, 0)
  } catch (error) {
    fatal = `login failed: ${messageOf(error)}`
    throw error
  }
  if (!landed.includes('#/login')) note(`PASS logged in (${driver.scrubUrl(landed)})`)
  else note(`FAIL login did not land on console (${landed})`)

  // The whole sweep runs on the mobile WebView footprint; DataTable switches
  // to cards and the layout chrome switches below 768px.
  await page.cdp('Emulation.setDeviceMetricsOverride', EMULATION)

  const matrix: string[] = []
  for (const route of ROUTES) {
    const probes: Partial<Record<'light' | 'dark', ThemeProbe>> = {}
    const themeOk: Partial<Record<'light' | 'dark', boolean>> = {}
    for (const theme of THEMES) {
      const p = await load(theme, route.hash)
      probes[theme] = p
      const classOk = p.dark === (theme === 'dark')
      note(`${classOk ? 'PASS' : 'FAIL'} ${route.label} ${theme} html class ${p.dark ? 'dark' : 'light'}`)
      const overflowOk = p.scrollWidth <= p.innerWidth
      note(`${overflowOk ? 'PASS' : 'FAIL'} ${route.label} ${theme} scrollWidth ${p.scrollWidth} <= innerWidth ${p.innerWidth}`)
      const landedOk = p.hash.includes(route.hash.slice(1))
      note(`${landedOk ? 'PASS' : 'FAIL'} ${route.label} ${theme} landed ${p.hash}`)
      const paintOk = p.offThemeSurfaces.length === 0
      note(`${paintOk ? 'PASS' : 'FAIL'} ${route.label} ${theme} off-theme surfaces ${p.offThemeSurfaces.length === 0 ? '0' : JSON.stringify(p.offThemeSurfaces)}`)
      themeOk[theme] = classOk && overflowOk && landedOk && paintOk
      await page.screenshot({ path: join(shotsDir, `${route.label}-${theme}.png`) })
    }
    const light = probes.light!
    const dark = probes.dark!
    const flipOk = light.bg1 !== dark.bg1 && light.bg1 !== '' && dark.bg1 !== ''
    note(`${flipOk ? 'PASS' : 'FAIL'} ${route.label} token --ui-color-bg-1 light='${light.bg1}' dark='${dark.bg1}'`)
    matrix.push(
      `MATRIX ${route.label} light=${themeOk.light ? 'ok' : 'FAIL'} dark=${themeOk.dark ? 'ok' : 'FAIL'} flip=${flipOk ? 'ok' : 'FAIL'}`,
    )
  }
  for (const m of matrix) note(m)

  // One representative dialog: the member edit modal in dark. DataTable
  // renders cards below 768px; MemberRowActions ships a hidden desktop variant
  // and a visible small mobile variant, so pick the first VISIBLE 编辑 button
  // by geometry — page.click's first DOM match is the hidden desktop one.
  await load('dark', '#/contact/member')
  // The member list fetch lands after the SPA render; the trigger appears
  // with the first data card.
  await page.waitForFunction(
    () => document.querySelectorAll('.data-table-card-actions').length > 0,
    undefined,
    { timeout: 15000 },
  )
  const clicked = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll('.data-table-card-actions button')]
    const btn = buttons.find(
      b => (b.textContent || '').trim() === '编辑' && b.getClientRects().length > 0,
    )
    if (!btn) return false
    btn.click()
    return true
  })
  if (!clicked) note('FAIL member edit modal: no visible 编辑 trigger (member list empty?)')
  await page.waitForTimeout(2500)
  const modal = await page.evaluate(() => {
    const open = (el: HTMLElement): boolean => {
      const cs = getComputedStyle(el)
      const rect = el.getBoundingClientRect()
      return cs.display !== 'none' && cs.visibility !== 'hidden' && rect.width > 0 && rect.height > 0
    }
    // .ui-modal is position:fixed, so offsetParent is null; judge by paint.
    const m = [...document.querySelectorAll<HTMLElement>('.ui-modal')]
      .filter(open)
      .pop()
    if (!m) return null
    const bgOf = (el: Element): string => {
      const bg = getComputedStyle(el).backgroundColor
      return bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : ''
    }
    const inner = m.querySelector('.ui-modal-content') ?? m.firstElementChild ?? m
    return { bg: bgOf(inner) || bgOf(m) }
  })
  if (modal) {
    const darkBg = modal.bg && modal.bg !== 'rgb(255, 255, 255)'
    note(`${darkBg ? 'PASS' : 'FAIL'} member-edit-modal dark background ${modal.bg}`)
  }
  else {
    note('FAIL member edit modal not visible in dark')
  }
  await page.screenshot({ path: join(shotsDir, 'member-edit-modal-dark.png') })
  await closeModals()
} catch (error) {
  if (fatal) note(`FAIL ${fatal}`)
  else note(`FAIL unexpected error: ${messageOf(error)}`)
} finally {
  note(`EVIDENCE screenshots, assertions.log in ${CFG.outDir}`)
  const rc = failures()
  note(`RESULT dark-mode failures=${rc}`)
  writeFileSync(join(CFG.outDir, 'assertions.log'), `${lines.join('\n')}\n`)
  process.exitCode = rc === 0 ? 0 : 1
  if (rc === 0) await task.finish({ keep: [] })
  else
    console.log(
      `space ${task.spaceId} left open for debugging; finish it with taskSpace(${task.spaceId}).finish({keep:[]})`,
    )
}
