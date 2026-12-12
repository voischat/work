import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  loadSavedAccounts,
  recordSuccessfulLogin,
  removeSavedAccount,
  type SavedAccount,
} from '../src/auth-store'

const ENTRY: SavedAccount = {
  label: 'qa',
  appId: 'app-1',
  appKey: 'key-1',
  account: '70009790',
  password: 'pw-1',
  countryCode: '0',
  md5: false,
  webSock: 'wss://stage.example',
  lastUsedAt: 1000,
}

let authDir: string
let authFile: string

beforeEach(() => {
  authDir = mkdtempSync(join(tmpdir(), 'tui-auth-'))
  authFile = join(authDir, 'auth.json')
  process.env.WEILA_TUI_AUTH = authFile
})

afterEach(() => {
  delete process.env.WEILA_TUI_AUTH
  rmSync(authDir, { recursive: true, force: true })
  vi.useRealTimers()
})

it('reads a missing, corrupt or wrong-shaped file as an empty list', () => {
  expect(loadSavedAccounts()).toEqual([])

  writeFileSync(authFile, 'not json{')

  expect(loadSavedAccounts()).toEqual([])

  writeFileSync(authFile, '"just a string"')

  expect(loadSavedAccounts()).toEqual([])

  writeFileSync(authFile, '{"accounts": 42}')

  expect(loadSavedAccounts()).toEqual([])
})

it('saves entries with mode 0600 and loads them newest first', () => {
  vi.useFakeTimers()

  vi.setSystemTime(1000)
  recordSuccessfulLogin({ ...ENTRY })

  vi.setSystemTime(2000)
  recordSuccessfulLogin({ ...ENTRY, label: undefined, appId: 'app-2', account: '70009791' })

  expect(statSync(authFile).mode & 0o777).toBe(0o600)

  const loaded = loadSavedAccounts()

  expect(loaded.map((entry) => entry.appId)).toEqual(['app-2', 'app-1'])
  expect(loaded[0].lastUsedAt).toBe(2000)
  expect(loaded[1].lastUsedAt).toBe(1000)
})

it('upserts on account, appId and webSock and refreshes lastUsedAt', () => {
  vi.useFakeTimers()

  vi.setSystemTime(1000)
  recordSuccessfulLogin({ ...ENTRY })

  vi.setSystemTime(5000)
  recordSuccessfulLogin({ ...ENTRY, password: 'pw-2' })

  vi.setSystemTime(6000)
  recordSuccessfulLogin({ ...ENTRY, webSock: undefined, password: 'pw-3' })

  const loaded = loadSavedAccounts()

  expect(loaded).toHaveLength(2)
  expect(loaded[0]).toMatchObject({ appId: 'app-1', password: 'pw-3', lastUsedAt: 6000 })
  expect(loaded[1]).toMatchObject({ appId: 'app-1', password: 'pw-2', lastUsedAt: 5000 })
})

it('keeps the stored label when a later login of the same entry has none', () => {
  vi.useFakeTimers()

  vi.setSystemTime(1000)
  recordSuccessfulLogin({ ...ENTRY })

  vi.setSystemTime(2000)
  recordSuccessfulLogin({ ...ENTRY, label: undefined, password: 'pw-2' })

  const loaded = loadSavedAccounts()

  expect(loaded).toHaveLength(1)
  expect(loaded[0].label).toBe('qa')
  expect(loaded[0].password).toBe('pw-2')
})

it('preserves unknown fields through an upsert', () => {
  writeFileSync(
    authFile,
    JSON.stringify({ accounts: [{ ...ENTRY, note: '手动备注', lastUsedAt: 1000 }] }),
  )

  recordSuccessfulLogin({ ...ENTRY, password: 'pw-2' })

  const loaded = loadSavedAccounts()

  expect(loaded).toHaveLength(1)
  expect(loaded[0].password).toBe('pw-2')

  const onDisk: { accounts: Array<{ note?: string }> } = JSON.parse(readFileSync(authFile, 'utf8'))

  expect(onDisk.accounts[0].note).toBe('手动备注')
})

it('drops malformed entries and keeps the valid ones', () => {
  writeFileSync(
    authFile,
    JSON.stringify({
      accounts: [
        { ...ENTRY, appId: 42 },
        { ...ENTRY, md5: 'no' },
        { ...ENTRY, lastUsedAt: undefined },
        ENTRY,
      ],
    }),
  )

  const loaded = loadSavedAccounts()

  expect(loaded).toHaveLength(1)
  expect(loaded[0].account).toBe('70009790')
})

it('replaces a corrupt file with the next successful save', () => {
  writeFileSync(authFile, 'broken{')

  recordSuccessfulLogin({ ...ENTRY })

  const loaded = loadSavedAccounts()

  expect(loaded).toHaveLength(1)
  expect(loaded[0].account).toBe('70009790')
})

it('removes the keyed entry and leaves the file untouched when the key misses', () => {
  recordSuccessfulLogin({ ...ENTRY })
  recordSuccessfulLogin({ ...ENTRY, appId: 'app-2', label: undefined })

  removeSavedAccount({ account: '70009790', appId: 'app-1', webSock: 'wss://stage.example' })

  expect(loadSavedAccounts().map((entry) => entry.appId)).toEqual(['app-2'])

  const before = readFileSync(authFile, 'utf8')

  removeSavedAccount({ account: '70009791', appId: 'app-1' })

  expect(readFileSync(authFile, 'utf8')).toBe(before)
})
