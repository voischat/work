import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import process from 'node:process'

export interface SavedLoginInput {
  label?: string
  appId: string
  appKey: string
  account: string
  password: string
  countryCode: string
  md5: boolean
  webSock?: string
}

export type SavedAccount = SavedLoginInput & { lastUsedAt: number }

export interface SavedAccountKey {
  account: string
  appId: string
  webSock?: string
}

const RESERVED_FIELDS = new Set([
  'label',
  'appId',
  'appKey',
  'account',
  'password',
  'countryCode',
  'md5',
  'webSock',
  'lastUsedAt',
])

function authFilePath(): string {
  const override = process.env.WEILA_TUI_AUTH

  return override !== undefined && override !== ''
    ? override
    : join(homedir(), '.voischat', 'tui-auth.json')
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function accountKeyOf(entry: SavedAccountKey): string {
  return JSON.stringify([entry.account, entry.appId, entry.webSock ?? null])
}

function parseEntry(raw: unknown): SavedAccount | undefined {
  if (!isRecord(raw)) return undefined

  const record = raw

  if (
    !isString(record.appId) ||
    !isString(record.appKey) ||
    !isString(record.account) ||
    !isString(record.password) ||
    !isString(record.countryCode) ||
    typeof record.md5 !== 'boolean' ||
    typeof record.lastUsedAt !== 'number'
  ) {
    return undefined
  }

  const extras: Record<string, unknown> = {}

  for (const [field, value] of Object.entries(record)) {
    if (!RESERVED_FIELDS.has(field)) extras[field] = value
  }

  const entry: SavedAccount = {
    ...extras,
    appId: record.appId,
    appKey: record.appKey,
    account: record.account,
    password: record.password,
    countryCode: record.countryCode,
    md5: record.md5,
    lastUsedAt: record.lastUsedAt,
  }

  if (isString(record.label)) entry.label = record.label
  if (isString(record.webSock)) entry.webSock = record.webSock

  return entry
}

function parseFile(raw: unknown): SavedAccount[] {
  if (!isRecord(raw)) return []

  const accounts = raw.accounts

  if (!Array.isArray(accounts)) return []

  const parsed: SavedAccount[] = []

  for (const entry of accounts) {
    const saved = parseEntry(entry)

    if (saved !== undefined) parsed.push(saved)
  }

  return parsed
}

function writeAccounts(accounts: SavedAccount[]): void {
  const path = authFilePath()
  const temp = `${path}.${process.pid}.tmp`

  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(temp, `${JSON.stringify({ accounts }, null, 2)}\n`, { mode: 0o600 })
  renameSync(temp, path)
}

export function loadSavedAccounts(): SavedAccount[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(authFilePath(), 'utf8'))

    return parseFile(parsed).toSorted((a, b) => b.lastUsedAt - a.lastUsedAt)
  } catch {
    return []
  }
}

export function recordSuccessfulLogin(entry: SavedLoginInput): void {
  try {
    const accounts = loadSavedAccounts()
    const key = accountKeyOf(entry)
    const previous = accounts.find((account) => accountKeyOf(account) === key)
    const rest = accounts.filter((account) => accountKeyOf(account) !== key)
    const merged: SavedAccount = {
      ...previous,
      appId: entry.appId,
      appKey: entry.appKey,
      account: entry.account,
      password: entry.password,
      countryCode: entry.countryCode,
      md5: entry.md5,
      lastUsedAt: Date.now(),
    }

    if (entry.label !== undefined) merged.label = entry.label
    if (entry.webSock !== undefined) merged.webSock = entry.webSock

    writeAccounts([...rest, merged])
  } catch {
    return
  }
}

export function removeSavedAccount(key: SavedAccountKey): void {
  try {
    const accounts = loadSavedAccounts()
    const rest = accounts.filter((account) => accountKeyOf(account) !== accountKeyOf(key))

    if (rest.length === accounts.length) return

    writeAccounts(rest)
  } catch {
    return
  }
}
