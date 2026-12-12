import { expect, it } from 'vitest'
import { parseKeypress } from '@opentui/core'
import { WL_DataPrepareState, WL_ExtEventID } from '@vois/weila-sdk-node'
import { testRender } from '@opentui/solid'
import { App } from '../src/App'
import { createAppHost } from '../src/app-host'
import { installKeys, type MessageScroller } from '../src/keys'
import { createFakeHostHarness, textMessage } from './fake-host'

const WIDTH = 96
const HEIGHT = 24

interface Harness {
  harness: ReturnType<typeof createFakeHostHarness>
  t: Awaited<ReturnType<typeof testRender>>
  store: ReturnType<typeof createAppHost>
  scroller: MessageScroller
  dispose: () => Promise<void>
}

async function loggedInApp(): Promise<Harness> {
  const harness = createFakeHostHarness()
  const sessionType = harness.sessions[0].sessionType
  const history = Array.from({ length: 60 }, (_, i) =>
    textMessage('2001', sessionType, i + 3, `历史消息 ${i + 1}`),
  )

  for (const msg of history) harness.seedHistory(msg)

  const store = createAppHost(harness.host, {
    defaults: { account: '16675440001', password: 'secret' },
  })
  const scroller: MessageScroller = { current: undefined }
  const t = await testRender(() => <App store={store} scroller={scroller} />, {
    width: WIDTH,
    height: HEIGHT,
  })

  installKeys(t.renderer, store, () => {}, scroller)
  await t.renderOnce()
  t.mockInput.pressEnter()
  await t.waitFor(() => store.auth().status === 'logged-in')

  harness.emitEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, {
    state: WL_DataPrepareState.PREPARE_SUCC_END,
    msg: '',
  })

  await t.waitFor(() => store.synced())
  await t.waitFor(() => store.messages().length === 20)
  await t.renderOnce()

  return {
    harness,
    t,
    store,
    scroller,
    dispose: () => t.dispose(),
  }
}

it('scrolls the messages panel with pageup and pagedown', async () => {
  const h = await loggedInApp()

  try {
    const session = h.store.activeSession()

    if (session === undefined) throw new Error('no active session')
    if (h.scroller.current === undefined) throw new Error('messages scrollbox missing')

    for (let i = 0; i < 30; i++) {
      h.harness.emitMessage(textMessage('2001', session.sessionType, 100 + i, `追加消息 ${i + 1}`))
    }

    await h.t.waitFor(() => h.store.messages().length === 50)
    await h.t.renderOnce()

    const box = h.scroller.current
    const stuck = box.scrollTop

    await h.t.mockInput.pressKeys(['\x1b[5~'])
    await h.t.renderOnce()

    const up = box.scrollTop

    await h.t.mockInput.pressKeys(['\x1b[6~'])
    await h.t.renderOnce()
    await h.t.renderOnce()

    expect(stuck).toBe(30)
    expect(up).toBe(10)
    expect(box.scrollTop).toBe(30)
  } finally {
    await h.dispose()
  }
})

it('moves focus back to the sessions list on escape', async () => {
  const h = await loggedInApp()

  try {
    expect(h.store.focus()).toBe('sessions')

    h.t.mockInput.pressTab()
    await h.t.renderOnce()
    expect(h.store.focus()).toBe('composer')

    const escape = parseKeypress('\x1b')

    if (escape === null) throw new Error('escape key failed to parse')

    h.t.renderer.keyInput.processParsedKey(escape)
    await h.t.renderOnce()
    expect(h.store.focus()).toBe('sessions')
  } finally {
    await h.dispose()
  }
})

it('recalls sent messages with arrows in the composer', async () => {
  const h = await loggedInApp()
  const session = h.store.activeSession()

  try {
    h.t.mockInput.pressTab()
    await h.t.renderOnce()

    await h.t.mockInput.typeText('第一条')
    h.t.mockInput.pressEnter()
    await h.t.waitFor(() => h.harness.sendCalls.length === 1)
    await h.t.renderOnce()

    await h.t.mockInput.typeText('第二条')
    h.t.mockInput.pressEnter()
    await h.t.waitFor(() => h.harness.sendCalls.length === 2)
    await h.t.renderOnce()

    expect(h.store.draft()).toBe('')

    await h.t.mockInput.pressKeys(['\x1b[A'], 10)
    await h.t.renderOnce()
    expect(h.store.draft()).toBe('第二条')

    await h.t.mockInput.pressKeys(['\x1b[A'], 10)
    await h.t.renderOnce()
    expect(h.store.draft()).toBe('第一条')

    await h.t.mockInput.pressKeys(['\x1b[B'], 10)
    await h.t.renderOnce()
    expect(h.store.draft()).toBe('第二条')

    await h.t.mockInput.pressKeys(['\x1b[B'], 10)
    await h.t.renderOnce()
    expect(h.store.draft()).toBe('')
    expect(h.harness.sendCalls.map((call) => call.text)).toEqual(['第一条', '第二条'])
    expect(session?.sessionId).toBe('2001')
  } finally {
    await h.dispose()
  }
})

it('selects a session by clicking its row and keeps the focus', async () => {
  const h = await loggedInApp()

  try {
    expect(h.store.activeSession()?.sessionId).toBe('2001')
    expect(h.store.focus()).toBe('sessions')

    await h.t.mockMouse.click(10, 2)
    await h.t.waitFor(() => h.store.activeSession()?.sessionId === '2002')
    await h.t.renderOnce()

    expect(h.store.activeSession()?.sessionId).toBe('2002')
    expect(h.store.focus()).toBe('sessions')
  } finally {
    await h.dispose()
  }
})

it('focuses the composer when it is clicked', async () => {
  const h = await loggedInApp()

  try {
    expect(h.store.focus()).toBe('sessions')

    await h.t.mockMouse.click(60, HEIGHT - 2)
    await h.t.renderOnce()

    expect(h.store.focus()).toBe('composer')
  } finally {
    await h.dispose()
  }
})

it('scrolls the messages panel with the mouse wheel', async () => {
  const h = await loggedInApp()
  const session = h.store.activeSession()

  if (session === undefined) throw new Error('no active session')

  try {
    for (let i = 0; i < 30; i++) {
      h.harness.emitMessage(textMessage('2001', session.sessionType, 100 + i, `追加消息 ${i + 1}`))
    }

    await h.t.waitFor(() => h.store.messages().length === 50)
    await h.t.renderOnce()

    const box = h.scroller.current

    if (box === undefined) throw new Error('messages scrollbox missing')

    expect(box.scrollTop).toBe(30)

    await h.t.mockInput.pressKeys(['\x1b[<64;60;10M'])
    await h.t.renderOnce()

    const up = box.scrollTop

    await h.t.mockInput.pressKeys(['\x1b[<65;60;10M'])
    await h.t.renderOnce()
    await h.t.renderOnce()

    expect(up).toBeGreaterThan(0)
    expect(box.scrollTop).toBe(30)
  } finally {
    await h.dispose()
  }
})
