import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { testRender } from '@opentui/solid'
import { App } from '../src/App'
import { createAppHost } from '../src/app-host'
import { removeSavedAccount, type SavedAccount } from '../src/auth-store'
import { installKeys } from '../src/keys'
import { createFakeHostHarness } from './fake-host'

const WIDTH = 96
const HEIGHT = 24

const FIRST: SavedAccount = {
  label: 'qa',
  appId: 'app-qa',
  appKey: 'key-qa',
  account: '70009790',
  password: 'pw-qa',
  countryCode: '0',
  md5: false,
  webSock: 'wss://stage.example',
  lastUsedAt: 2000,
}

const SECOND: SavedAccount = {
  label: 'dev',
  appId: 'app-dev',
  appKey: 'key-dev',
  account: '70009791',
  password: 'pw-dev',
  countryCode: '0',
  md5: false,
  webSock: 'wss://stage.example',
  lastUsedAt: 1000,
}

let authDir: string
let authFile: string

beforeEach(() => {
  authDir = mkdtempSync(join(tmpdir(), 'tui-login-'))
  authFile = join(authDir, 'auth.json')
  process.env.WEILA_TUI_AUTH = authFile
})

afterEach(() => {
  delete process.env.WEILA_TUI_AUTH
  rmSync(authDir, { recursive: true, force: true })
})

it('shows both saved rows with the focused highlight and logs in with Enter', async () => {
  const harness = createFakeHostHarness()
  const store = createAppHost(harness.host, { savedAccounts: [FIRST, SECOND] })
  const t = await testRender(() => <App store={store} scroller={{ current: undefined }} />, {
    width: WIDTH,
    height: HEIGHT,
  })

  try {
    installKeys(t.renderer, store, () => {}, { current: undefined })
    await t.renderOnce()

    expect(store.focus()).toBe('saved')
    expect(t.captureCharFrame()).toContain('已保存的帐号')
    expect(t.captureCharFrame()).toContain('qa (70009790)')
    expect(t.captureCharFrame()).toContain('dev (70009791)')
    expect(t.captureCharFrame()).toContain('•••••')

    t.mockInput.pressEnter()
    await t.waitFor(() => store.auth().status === 'logged-in')

    expect(harness.loginCalls).toEqual([
      { account: '70009790', password: 'pw-qa', countryCode: '0', options: { md5: false } },
    ])
    expect(harness.authInfoCalls).toEqual([{ appId: 'app-qa', appKey: 'key-qa' }])
  } finally {
    await t.dispose()
  }
})

it('moves focus to the appId field on tab from the saved list', async () => {
  const harness = createFakeHostHarness()
  const store = createAppHost(harness.host, { savedAccounts: [FIRST, SECOND] })
  const t = await testRender(() => <App store={store} scroller={{ current: undefined }} />, {
    width: WIDTH,
    height: HEIGHT,
  })

  try {
    installKeys(t.renderer, store, () => {}, { current: undefined })
    await t.renderOnce()

    t.mockInput.pressTab()
    await t.renderOnce()

    expect(store.focus()).toBe('appId')
    expect(t.captureCharFrame()).not.toContain('▸')
  } finally {
    await t.dispose()
  }
})

it('logs in with the clicked row and with arrowed selection', async () => {
  const harness = createFakeHostHarness()
  const store = createAppHost(harness.host, { savedAccounts: [FIRST, SECOND] })
  const t = await testRender(() => <App store={store} scroller={{ current: undefined }} />, {
    width: WIDTH,
    height: HEIGHT,
  })

  try {
    installKeys(t.renderer, store, () => {}, { current: undefined })
    await t.renderOnce()

    await t.mockInput.pressKeys(['ARROW_DOWN'])
    await t.renderOnce()
    expect(store.savedCursor()).toBe(1)

    await t.mockInput.pressKeys(['ARROW_UP'])
    await t.renderOnce()
    await t.mockInput.pressKeys(['ARROW_UP'])
    await t.renderOnce()
    expect(store.savedCursor()).toBe(0)

    await t.mockMouse.click(30, 11)
    await t.waitFor(() => store.auth().status === 'logged-in')

    expect(harness.loginCalls).toEqual([
      { account: '70009791', password: 'pw-dev', countryCode: '0', options: { md5: false } },
    ])
  } finally {
    await t.dispose()
  }
})

it('removes the focused entry from the file and the screen on d', async () => {
  writeFileSync(authFile, JSON.stringify({ accounts: [FIRST, SECOND] }))

  const harness = createFakeHostHarness()
  const store = createAppHost(harness.host, {
    savedAccounts: [FIRST, SECOND],
    onRemoveSavedAccount: removeSavedAccount,
  })
  const t = await testRender(() => <App store={store} scroller={{ current: undefined }} />, {
    width: WIDTH,
    height: HEIGHT,
  })

  try {
    installKeys(t.renderer, store, () => {}, { current: undefined })
    await t.renderOnce()

    await t.mockInput.pressKeys(['d'])
    await t.waitFor(() => store.savedAccounts().length === 1)
    await t.renderOnce()

    const frame = t.captureCharFrame()

    expect(frame).not.toContain('qa (70009790)')
    expect(frame).toContain('dev (70009791)')

    const onDisk: { accounts: Array<{ account: string }> } = JSON.parse(
      readFileSync(authFile, 'utf8'),
    )

    expect(onDisk.accounts.map((account) => account.account)).toEqual(['70009791'])
  } finally {
    await t.dispose()
  }
})
