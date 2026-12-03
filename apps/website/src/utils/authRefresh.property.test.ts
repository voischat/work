import type { RefreshDeps } from './authRefresh'
import { describe, expect, it } from 'vitest'
import { needsRefresh, refreshAuth } from './authRefresh'

const NOW = 1_700_000_000_000
const STORED_TOKEN = 'stored-access-token'
const STORED_REFRESH = 'stored-refresh-token'
const NEW_TOKENS = {
  access_token: 'new-access-token',
  refresh_token: 'new-refresh-token',
  expires_in: 7200,
}

function makeStorage(initial: Record<string, string>) {
  const values = new Map(Object.entries(initial))

  return {
    getItem: (key: string) => values.get(key) ?? null,
    set: (key: string, value: string) => values.set(key, value),
  }
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function recordingFetch() {
  let calls = 0
  const impl = (async () => {
    calls += 1
    return jsonResponse({ errcode: 0, data: NEW_TOKENS })
  }) as unknown as typeof fetch

  return {
    fetch: impl,
    calls: () => calls,
  }
}

function makeDeps(storage: ReturnType<typeof makeStorage>, fetchImpl: typeof fetch, now: number): RefreshDeps {
  return {
    storage,
    fetch: fetchImpl,
    now: () => now,
    buildUrl: async () => 'https://api.example.com/v2/corp/auth/refresh',
  }
}

function freshStorage(loginTime: number, expiresIn: number) {
  return makeStorage({
    token: STORED_TOKEN,
    refresh_token: STORED_REFRESH,
    expires_in: String(expiresIn),
    login_time: String(loginTime),
  })
}

describe('needsRefresh turns on exactly after half the token lifetime', () => {
  const loginTimes = [0, 1000, NOW]
  const lifetimes = [0, 1, 2, 7, 100, 7200]

  it('matches the boundary comparison for every timestamp around the boundary', () => {
    for (const loginTime of loginTimes) {
      for (const expiresIn of lifetimes) {
        const boundary = loginTime + (expiresIn / 2) * 1000
        const points = [
          boundary - 1000,
          boundary - 1,
          boundary,
          boundary + 1,
          boundary + 1000,
        ]

        for (const now of points)
          expect(needsRefresh(loginTime, expiresIn, now), `login ${loginTime} lifetime ${expiresIn} now ${now}`).toBe(now > boundary)
      }
    }
  })

  it('is monotonic in now: once true, every later instant is true', () => {
    for (const loginTime of loginTimes) {
      for (const expiresIn of lifetimes) {
        const boundary = loginTime + (expiresIn / 2) * 1000
        const points = [
          boundary - 1000,
          boundary - 1,
          boundary,
          boundary + 1,
          boundary + 1000,
        ]
        const results = points.map(now => needsRefresh(loginTime, expiresIn, now))

        for (let index = 1; index < results.length; index++) {
          if (results[index - 1])
            expect(results[index], `login ${loginTime} lifetime ${expiresIn}`).toBe(true)
        }
      }
    }
  })

  it('treats the exact half-lifetime instant as still fresh', () => {
    expect(needsRefresh(0, 2, 999)).toBe(false)
    expect(needsRefresh(0, 2, 1000)).toBe(false)
    expect(needsRefresh(0, 2, 1001)).toBe(true)
    expect(needsRefresh(0, 0, 0)).toBe(false)
    expect(needsRefresh(0, 0, 1)).toBe(true)
  })
})

describe('refreshAuth does not fetch while the stored token is fresh', () => {
  it('reuses the stored tokens for every still-fresh timestamp', async () => {
    for (const expiresIn of [1, 2, 100, 7200, 86400]) {
      const halfLifetime = (expiresIn / 2) * 1000

      for (const offset of [0, halfLifetime / 4, halfLifetime]) {
        const loginTime = NOW
        const storage = freshStorage(loginTime, expiresIn)
        const recorder = recordingFetch()

        const result = await refreshAuth(makeDeps(storage, recorder.fetch, loginTime + offset))

        expect(recorder.calls(), `lifetime ${expiresIn} offset ${offset}`).toBe(0)
        expect(result).toEqual({
          tokens: {
            access_token: STORED_TOKEN,
            refresh_token: STORED_REFRESH,
            expires_in: expiresIn,
          },
          loginTime,
        })
      }
    }
  })

  it('does fetch once the stored token is past half its lifetime', async () => {
    const loginTime = NOW
    const expiresIn = 7200
    const storage = freshStorage(loginTime, expiresIn)
    const recorder = recordingFetch()
    const now = loginTime + (expiresIn / 2) * 1000 + 1

    const result = await refreshAuth(makeDeps(storage, recorder.fetch, now))

    expect(recorder.calls()).toBe(1)
    expect(result).toEqual({ tokens: NEW_TOKENS, loginTime: now })
  })

  it('does fetch when no stored token exists even with fresh timestamps', async () => {
    const loginTime = NOW
    const storage = makeStorage({
      refresh_token: STORED_REFRESH,
      expires_in: '7200',
      login_time: String(loginTime),
    })
    const recorder = recordingFetch()

    const result = await refreshAuth(makeDeps(storage, recorder.fetch, loginTime))

    expect(recorder.calls()).toBe(1)
    expect(result.tokens).toEqual(NEW_TOKENS)
  })

  it('does fetch when lifetime metadata is missing', async () => {
    const storage = makeStorage({ token: STORED_TOKEN, refresh_token: STORED_REFRESH })
    const recorder = recordingFetch()

    await refreshAuth(makeDeps(storage, recorder.fetch, NOW))

    expect(recorder.calls()).toBe(1)
  })
})
