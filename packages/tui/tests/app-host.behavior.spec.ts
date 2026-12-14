import { describe, expect, it } from 'vitest'
import { WL_DataPrepareState, WL_ExtEventID } from '@vois/weila-sdk-node'
import { createAppHost } from '../src/app-host'
import type { SavedAccount, SavedAccountKey, SavedLoginInput } from '../src/auth-store'
import { createFakeHostHarness, textMessage, textOf } from './fake-host'

describe('createAppHost auth flow', () => {
  it('moves ready, logging-in, logged-in with the resolved user and default login options', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    expect(store.auth().status).toBe('ready')

    store.submitLogin({ appId: '', appKey: '', account: '16675440001', password: 'secret' })

    expect(store.auth().status).toBe('logging-in')

    await harness.flush()

    expect(store.auth().status).toBe('logged-in')
    expect(store.auth().user?.userId).toBe(harness.user.userId)
    expect(harness.loginCalls).toEqual([
      { account: '16675440001', password: 'secret', countryCode: '0', options: { md5: false } },
    ])
  })

  it('carries the md5 and country options through to the core login', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host, { md5: true, countryCode: '86' })

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    expect(harness.loginCalls).toEqual([
      { account: 'a', password: 'p', countryCode: '86', options: { md5: true } },
    ])
  })

  it('applies typed appId and appKey through setAuthInfo and skips it when blank', async () => {
    const withKeys = createFakeHostHarness()
    const storeWithKeys = createAppHost(withKeys.host)

    storeWithKeys.submitLogin({ appId: 'app-1', appKey: 'key-1', account: 'a', password: 'p' })

    await withKeys.flush()

    expect(withKeys.authInfoCalls).toEqual([{ appId: 'app-1', appKey: 'key-1' }])

    const withoutKeys = createFakeHostHarness()
    const storeWithoutKeys = createAppHost(withoutKeys.host)

    storeWithoutKeys.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await withoutKeys.flush()

    expect(withoutKeys.authInfoCalls).toEqual([])
  })

  it('lands login failure in the error status with the error text and allows a retry', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    harness.failNextLogin(new Error('密码错误'))

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    expect(store.auth().status).toBe('error')
    expect(store.auth().error).toBe('密码错误')

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    expect(store.auth().status).toBe('logging-in')

    await harness.flush()

    expect(store.auth().status).toBe('logged-in')
  })
})

describe('createAppHost session feed', () => {
  it('subscribes to the session list immediately after login and selects the first session with its history', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    expect(store.sessions()).toEqual(harness.sessions)
    expect(store.activeSession()?.sessionId).toBe('2001')
    expect(store.messages().map((msg) => textOf(msg))).toEqual(['王工 的第一条', '王工 的第二条'])
    expect(harness.subscriptions).toEqual([
      { topic: 'sessionList', filter: undefined, immediately: true },
      {
        topic: 'messages',
        filter: { sessionId: '2001', sessionType: harness.sessions[0].sessionType },
        immediately: undefined,
      },
    ])
  })

  it('moves the selection with the cursor and swaps the message panel to the new session', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    store.moveSessionCursor(1)

    await harness.flush()

    expect(store.activeSession()?.sessionId).toBe('2002')
    expect(store.messages().map((msg) => textOf(msg))).toEqual(['李工 的第一条', '李工 的第二条'])

    store.moveSessionCursor(-1)

    await harness.flush()

    expect(store.activeSession()?.sessionId).toBe('2001')
  })

  it('keeps live messages out of the panel once the selection moved away', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    store.moveSessionCursor(1)

    await harness.flush()

    harness.emitMessage(textMessage('2001', harness.sessions[0].sessionType, 9, '迟到消息'))

    await harness.flush()

    expect(store.messages().some((msg) => textOf(msg) === '迟到消息')).toBe(false)
  })

  it('re-pulls the open session history when the list refreshes so offline-synced messages surface', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)
    const sessionType = harness.sessions[0].sessionType

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    harness.seedHistory(textMessage('2001', sessionType, 5, '离线期间的语音'))

    expect(store.messages().some((msg) => textOf(msg) === '离线期间的语音')).toBe(false)

    harness.emitSessionUpdate()

    await harness.flush()

    expect(store.activeSession()?.sessionId).toBe('2001')
    expect(store.messages().map((msg) => textOf(msg))).toEqual([
      '王工 的第一条',
      '王工 的第二条',
      '离线期间的语音',
    ])
  })
})

describe('createAppHost message feed', () => {
  it('merges live messages deduped by msgId with newest last', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)
    const sessionType = harness.sessions[0].sessionType

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    harness.emitMessage(textMessage('2001', sessionType, 7, '刚到的消息'))

    await harness.flush()

    expect(store.messages().map((msg) => msg.msgId)).toEqual([1, 2, 7])
    expect(textOf(store.messages().at(-1))).toBe('刚到的消息')

    harness.emitMessage(textMessage('2001', sessionType, 1, '替换后的第一条'))

    await harness.flush()

    expect(store.messages().map((msg) => msg.msgId)).toEqual([1, 2, 7])
    expect(textOf(store.messages()[0])).toBe('替换后的第一条')
  })

  it('blocks sends until the data prepare lands and lets them through afterwards', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    expect(store.synced()).toBe(false)

    store.sendMessage('太早的消息')

    expect(harness.sendCalls).toEqual([])
    expect(store.notice()).toBe('会话数据同步中，请稍候再发')

    harness.emitEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, {
      state: WL_DataPrepareState.PREPARE_SUCC_END,
      msg: '',
    })

    expect(store.synced()).toBe(true)

    store.sendMessage('就绪后的消息')

    await harness.flush()

    expect(store.notice()).toBeUndefined()
    expect(harness.sendCalls).toEqual([
      { sessionId: '2001', sessionType: harness.sessions[0].sessionType, text: '就绪后的消息' },
    ])
  })

  it('applies the saved entry websock to the host before login', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    store.submitLogin({
      appId: 'app-1',
      appKey: 'key-1',
      account: 'a',
      password: 'p',
      webSock: 'wss://entry.example',
    })

    await harness.flush()

    expect(harness.webSockCalls).toEqual(['wss://entry.example'])
  })

  it('routes a saved entry websock through setWebSock ahead of the login', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    store.submitLogin({
      appId: '',
      appKey: '',
      account: 'a',
      password: 'p',
      webSock: 'wss://via-saved',
    })

    expect(harness.webSockCalls).toEqual(['wss://via-saved'])
  })

  it('sends from the active session only with non-blank text and reports a failed send as a notice', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host)

    store.submitLogin({ appId: '', appKey: '', account: 'a', password: 'p' })

    await harness.flush()

    harness.emitEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, {
      state: WL_DataPrepareState.PREPARE_SUCC_END,
      msg: '',
    })

    store.sendMessage('   ')

    expect(harness.sendCalls).toEqual([])

    store.sendMessage('  你好  ')

    await harness.flush()

    expect(harness.sendCalls).toEqual([
      { sessionId: '2001', sessionType: harness.sessions[0].sessionType, text: '你好' },
    ])
    expect(store.notice()).toBeUndefined()

    harness.setSendResult(false)
    store.sendMessage('第二条')

    await harness.flush()

    expect(store.notice()).toBe(`消息未送达 ${harness.sessions[0].sessionName}`)

    harness.setSendResult(true)
    store.sendMessage('第三条')

    await harness.flush()

    expect(store.notice()).toBeUndefined()
  })
})

describe('createAppHost saved accounts', () => {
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
    ...FIRST,
    label: undefined,
    appId: 'app-dev',
    account: '70009791',
    lastUsedAt: 1000,
  }

  it('logs in with the saved entry fields through submitSavedLogin and keeps launch-time options', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host, {
      savedAccounts: [FIRST, SECOND],
      countryCode: '86',
      md5: true,
    })

    expect(store.focus()).toBe('saved')
    expect(store.savedCursor()).toBe(0)

    store.submitSavedLogin()

    await harness.flush()

    expect(harness.loginCalls).toEqual([
      { account: '70009790', password: 'pw-qa', countryCode: '86', options: { md5: true } },
    ])
    expect(harness.authInfoCalls).toEqual([{ appId: 'app-qa', appKey: 'key-qa' }])
  })

  it('submits the picked saved entry index even when another field holds focus', async () => {
    const harness = createFakeHostHarness()
    const store = createAppHost(harness.host, { savedAccounts: [FIRST, SECOND] })

    store.setFocus('account')
    store.submitSavedLogin(1)

    await harness.flush()

    expect(harness.loginCalls).toEqual([
      { account: '70009791', password: 'pw-qa', countryCode: '0', options: { md5: false } },
    ])
  })

  it('fires onLoginSuccess with the submitted credentials on success and not on failure', async () => {
    const harness = createFakeHostHarness()
    const seen: SavedLoginInput[] = []
    const store = createAppHost(harness.host, {
      countryCode: '86',
      md5: true,
      onLoginSuccess: (entry) => {
        seen.push(entry)
      },
    })

    harness.failNextLogin(new Error('密码错误'))

    store.submitLogin({ appId: 'app-1', appKey: 'key-1', account: 'a', password: 'p' })

    await harness.flush()

    expect(seen).toEqual([])

    store.submitLogin({ appId: 'app-1', appKey: 'key-1', account: 'a', password: 'p' })

    await harness.flush()

    expect(seen).toEqual([
      {
        appId: 'app-1',
        appKey: 'key-1',
        account: 'a',
        password: 'p',
        countryCode: '86',
        md5: true,
      },
    ])
  })

  it('clamps the saved cursor and cycles saved-list first then the manual fields', () => {
    const store = createAppHost(createFakeHostHarness().host, { savedAccounts: [FIRST, SECOND] })

    store.moveSavedCursor(5)
    expect(store.savedCursor()).toBe(1)

    store.moveSavedCursor(1)
    expect(store.savedCursor()).toBe(1)

    store.moveSavedCursor(-5)
    expect(store.savedCursor()).toBe(0)

    store.cycleFocus(1)
    expect(store.focus()).toBe('appId')

    store.cycleFocus(-1)
    expect(store.focus()).toBe('saved')

    store.setFocus('password')
    store.cycleFocus(1)
    expect(store.focus()).toBe('saved')
  })

  it('starts on the account field and keeps the saved target out of the cycle when the list is empty', () => {
    const store = createAppHost(createFakeHostHarness().host)

    expect(store.focus()).toBe('account')

    store.setFocus('password')
    store.cycleFocus(1)

    expect(store.focus()).toBe('appId')
  })

  it('removes the focused saved entry, reports its key and clamps the cursor', () => {
    const removed: SavedAccountKey[] = []
    const store = createAppHost(createFakeHostHarness().host, {
      savedAccounts: [FIRST, SECOND],
      onRemoveSavedAccount: (key) => {
        removed.push(key)
      },
    })

    store.moveSavedCursor(1)
    store.removeSavedEntry()

    expect(store.savedAccounts()).toEqual([FIRST])
    expect(store.savedCursor()).toBe(0)
    expect(store.focus()).toBe('saved')
    expect(removed).toEqual([
      { account: '70009791', appId: 'app-dev', webSock: 'wss://stage.example' },
    ])
  })

  it('ignores removal when the saved list does not hold focus', () => {
    const removed: SavedAccountKey[] = []
    const store = createAppHost(createFakeHostHarness().host, {
      savedAccounts: [FIRST],
      onRemoveSavedAccount: (key) => {
        removed.push(key)
      },
    })

    store.setFocus('account')
    store.removeSavedEntry()

    expect(store.savedAccounts()).toEqual([FIRST])
    expect(removed).toEqual([])
  })
})
