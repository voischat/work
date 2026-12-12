import { expect, it } from 'vitest'
import { WL_DataPrepareState, WL_ExtEventID } from '@vois/weila-sdk-node'
import { testRender } from '@opentui/solid'
import { App } from '../src/App'
import { createAppHost } from '../src/app-host'
import type { MessageScroller } from '../src/keys'
import {
  audioMessage,
  commandMessage,
  fileMessage,
  imageMessage,
  imageWithoutSource,
  locationMessage,
  pttMessage,
  serviceMessage,
  switchMessage,
  unknownMessage,
  videoMessage,
  withdrawMessage,
} from './fixtures'
import { createFakeHostHarness } from './fake-host'
import type { WL_IDbMsgData } from '@vois/weila-sdk-node'

const WIDTH = 96
const HEIGHT = 24

interface RenderSession {
  frame: () => string
  dispose: () => Promise<void>
}

async function renderWithHistory(history: WL_IDbMsgData[]): Promise<RenderSession> {
  const harness = createFakeHostHarness({
    historyBySession: { 2001: history },
  })
  const store = createAppHost(harness.host, {
    defaults: { account: '16675440001', password: 'secret' },
  })
  const scroller: MessageScroller = { current: undefined }
  const t = await testRender(() => <App store={store} scroller={scroller} />, {
    width: WIDTH,
    height: HEIGHT,
  })

  await t.renderOnce()
  t.mockInput.pressEnter()
  await t.waitFor(() => store.auth().status === 'logged-in')

  harness.emitEvent(WL_ExtEventID.WL_EXT_DATA_PREPARE_IND, {
    state: WL_DataPrepareState.PREPARE_SUCC_END,
    msg: '',
  })

  await t.waitFor(() => store.synced())
  await t.waitFor(() => store.messages().length === history.length)
  await t.renderOnce()

  return { frame: () => t.captureCharFrame(), dispose: () => t.dispose() }
}

it('renders an audio message with its frame-count duration', async () => {
  const s = await renderWithHistory([audioMessage(1)])

  try {
    expect(s.frame()).toContain('[语音] 0:03')
  } finally {
    await s.dispose()
  }
})

it('renders an image message through the blocks renderer and falls back on no source', async () => {
  const s = await renderWithHistory([imageMessage(1)])

  try {
    expect(s.frame()).toContain('█')
  } finally {
    await s.dispose()
  }

  const fallback = await renderWithHistory([imageWithoutSource(1)])

  try {
    expect(fallback.frame()).toContain('[图片] 现场照片.png')
  } finally {
    await fallback.dispose()
  }
})

it('renders a video message with its thumbnail image and label', async () => {
  const withCover = await renderWithHistory([
    videoMessage(
      1,
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAQCAIAAAD4YuoOAAAAHUlEQVR42mPQqPhAU8QwasGoBaMWjFowasFQsAAABBggLg5K+eIAAAAASUVORK5CYII=',
    ),
  ])

  try {
    expect(withCover.frame()).toContain('█')
    expect(withCover.frame()).toContain('[视频] 部署录像.mp4')
  } finally {
    await withCover.dispose()
  }

  const plain = await renderWithHistory([videoMessage(1)])

  try {
    expect(plain.frame()).toContain('[视频] 部署录像.mp4')
  } finally {
    await plain.dispose()
  }
})

it('renders a file message with a human readable size', async () => {
  const s = await renderWithHistory([fileMessage(1)])

  try {
    expect(s.frame()).toContain('[文件] 回归报告.pdf (1.0 MB)')
  } finally {
    await s.dispose()
  }
})

it('renders a location message with its human readable place', async () => {
  const s = await renderWithHistory([locationMessage(1)])

  try {
    expect(s.frame()).toContain('[位置] 天安门广场 北京市东城区东长安街')
  } finally {
    await s.dispose()
  }
})

it('renders a ptt message with its duration', async () => {
  const s = await renderWithHistory([pttMessage(1)])

  try {
    expect(s.frame()).toContain('[对讲] 0:02')
  } finally {
    await s.dispose()
  }
})

it('renders withdraw messages as gray system lines by sender', async () => {
  const theirs = await renderWithHistory([withdrawMessage(1, 41003)])

  try {
    expect(theirs.frame()).toContain('对方撤回了一条消息')
  } finally {
    await theirs.dispose()
  }

  const mine = await renderWithHistory([withdrawMessage(1, 41001)])

  try {
    expect(mine.frame()).toContain('你撤回了一条消息')
  } finally {
    await mine.dispose()
  }
})

it('renders service payloads as system lines', async () => {
  const join = await renderWithHistory([
    serviceMessage(1, {
      type: 'session-member-change',
      action: 'join',
      members: [{ userId: 70016004, nick: '赵工' }],
    }),
  ])

  try {
    expect(join.frame()).toContain('赵工 加入了会话')
  } finally {
    await join.dispose()
  }

  const sos = await renderWithHistory([
    serviceMessage(1, { type: 'alarm-sos', address: '北京市东城区', info: '触发求救' }),
  ])

  try {
    expect(sos.frame()).toContain('设备 SOS 告警 北京市东城区 触发求救')
  } finally {
    await sos.dispose()
  }
})

it('renders switch, command and unknown payloads as system lines', async () => {
  const switched = await renderWithHistory([switchMessage(1)])

  try {
    expect(switched.frame()).toContain('workbench')
  } finally {
    await switched.dispose()
  }

  const command = await renderWithHistory([commandMessage(1)])

  try {
    expect(command.frame()).toContain('/status')
  } finally {
    await command.dispose()
  }

  const unknown = await renderWithHistory([unknownMessage(1)])

  try {
    expect(unknown.frame()).toContain('[不支持的消息类型]')
  } finally {
    await unknown.dispose()
  }
})
