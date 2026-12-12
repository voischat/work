import { expect, it } from 'vitest'
import { WL_DataPrepareState, WL_ExtEventID } from '@vois/weila-sdk-node'
import { testRender } from '@opentui/solid'
import { App } from '../src/App'
import { createAppHost } from '../src/app-host'
import { installKeys } from '../src/keys'
import { createFakeHostHarness } from './fake-host'

const WIDTH = 96
const HEIGHT = 24

it('renders the login form, reaches the main view after submit and swaps panels on session switch', async () => {
  const harness = createFakeHostHarness()
  const store = createAppHost(harness.host, {
    defaults: { account: '16675440001', password: 'secret' },
  })

  const t = await testRender(() => <App store={store} scroller={{ current: undefined }} />, {
    width: WIDTH,
    height: HEIGHT,
  })

  try {
    let quitCalled = false

    installKeys(
      t.renderer,
      store,
      () => {
        quitCalled = true
      },
      { current: undefined },
    )

    await t.renderOnce()

    expect(t.captureCharFrame()).toContain('微喇终端登录')

    t.mockInput.pressEnter()
    await t.waitFor(() => store.auth().status === 'logged-in')

    harness.emitEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, {
      state: WL_DataPrepareState.PREPARE_SUCC_END,
      msg: '',
    })

    await t.waitFor(() => store.synced())
    await t.renderOnce()

    const loggedInFrame = t.captureCharFrame()

    expect(loggedInFrame).toContain('会话')
    expect(loggedInFrame).toContain('王工 的第二条')
    expect(loggedInFrame).toContain('已登录 | 测试账号')
    expect(store.activeSession()?.sessionId).toBe('2001')

    await t.mockInput.pressKeys(['ARROW_DOWN'])
    await t.renderOnce()
    await t.waitFor(() => store.activeSession()?.sessionId === '2002')
    await t.renderOnce()

    expect(t.captureCharFrame()).toContain('李工 的第二条')
    expect(quitCalled).toBe(false)
  } finally {
    await t.dispose()
  }
})
