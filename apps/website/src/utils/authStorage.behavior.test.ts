import { describe, expect, it } from 'vitest'
import { clearAuthStorage } from './authStorage'

function createStorage(initial: Record<string, string>) {
  const store = new Map(Object.entries(initial))
  return {
    store,
    storage: {
      removeItem(key: string) {
        store.delete(key)
      },
    },
  }
}

describe('clearAuthStorage', () => {
  it('removes every auth key and keeps unrelated storage', () => {
    const { store, storage } = createStorage({
      token: 'token',
      refresh_token: 'refresh-token',
      expires_in: '3600',
      login_time: '1700000000000',
      auto_login: 'true',
      theme: 'dark',
    })

    clearAuthStorage(storage)

    for (const key of [
      'token',
      'refresh_token',
      'expires_in',
      'login_time',
      'auto_login',
    ])
      expect(store.has(key)).toBe(false)
    expect(store.get('theme')).toBe('dark')
  })

  it('does not throw when the storage never held the auth keys', () => {
    const { storage } = createStorage({})

    expect(() => clearAuthStorage(storage)).not.toThrow()
  })
})
