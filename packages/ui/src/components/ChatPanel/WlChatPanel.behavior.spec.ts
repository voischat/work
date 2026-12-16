import type { PanelCore, WlChatPanelProps } from './WlChatPanel.vue'
import type { WL_IDbMsgData, WL_IDbSession, WL_IDbUserInfo } from '@vois/weila-sdk-core'
import {
  WL_IDbMsgDataStatus,
  WL_IDbMsgDataType,
  WL_IDbSessionStatus,
  WL_IDbSessionType,
} from '@vois/weila-sdk-core'
import { mount } from '@vue/test-utils'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import WlChatComposer from './WlChatComposer.vue'
import WlChatPanel from './WlChatPanel.vue'

const scrollToDescriptor = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTo')
let scrollTo: ReturnType<typeof vi.fn>

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  scrollTo = vi.fn()
  Object.defineProperty(Element.prototype, 'scrollTo', { configurable: true, value: scrollTo })
})

afterAll(() => {
  if (scrollToDescriptor) {
    Object.defineProperty(Element.prototype, 'scrollTo', scrollToDescriptor)
  } else {
    Reflect.deleteProperty(Element.prototype, 'scrollTo')
  }
  vi.unstubAllGlobals()
})

class PanelFakeCore implements PanelCore {
  sessions: WL_IDbSession[] = []
  msgDatas: WL_IDbMsgData[] = []

  weila_onEvent = vi.fn()
  weila_offEvent = vi.fn()
  weila_getSessionsFromDb = vi.fn(async () => [...this.sessions])
  weila_getSessions = vi.fn(() => this.sessions)
  weila_updateSessionProfile = vi.fn(async () => undefined)
  weila_getGroupMembers = vi.fn(async () => [] as never[])
  weila_getMsgDatas = vi.fn(async () => [...this.msgDatas])
  weila_getUserInfo = vi.fn(async () => undefined)
  weila_playSingle = vi.fn(async () => true)
  weila_stopSingle = vi.fn(async (): Promise<void> => {})
  weila_pauseSingle = vi.fn(async () => true)
  weila_resumeSingle = vi.fn(async () => true)
  weila_getSinglePlayProgress = vi.fn(async () => 0)
  weila_setActiveSession = vi.fn(async () => true)
  weila_clearActiveSession = vi.fn(async () => true)
  weila_deleteSession = vi.fn(async () => true)
  weila_sendTextMsg = vi.fn(async () => true)
  weila_sendPosition = vi.fn(async () => true)
  weila_sendImage = vi.fn(async () => true)
  weila_sendFile = vi.fn(async () => true)
  weila_sendVideo = vi.fn(async () => true)
  weila_requestTalk = vi.fn(async () => true)
  weila_releaseTalk = vi.fn(async () => true)
  getLoginUserInfo = vi.fn((): WL_IDbUserInfo => ({
    userId: 42,
    weilaNum: '42',
    nick: '当前用户',
    avatar: '',
    countryCode: '86',
    email: '',
    phone: '',
    pinyinName: '',
    sex: 0,
    signature: '',
    status: 1,
    userType: 0,
    created: 0,
  }))
}

function makeSession(sessionId: string): WL_IDbSession {
  return {
    combo_id_type: `${sessionId}_1`,
    sessionId,
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    sessionName: `频道 ${sessionId}`,
    sessionAvatar: '',
    readMsgId: 0,
    lastMsgId: 0,
    latestUpdate: 1794454768,
    status: WL_IDbSessionStatus.SESSION_ACTIVATE,
  }
}

function makeMessage(msgId: number): WL_IDbMsgData {
  return {
    combo_id: `77_1_${msgId}_0`,
    senderId: 7,
    sessionId: '77',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    msgId,
    created: 1794454768 + msgId,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
    textData: `消息 ${msgId}`,
  }
}

function mountPanel(core: PanelFakeCore, extra: Omit<Partial<WlChatPanelProps>, 'core'> = {}) {
  return mount(WlChatPanel, {
    props: {
      core,
      currentUserId: 42,
      selectedSessionId: '77',
      selectedSessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      ...extra,
    },
  })
}

function makeReadyCore(): PanelFakeCore {
  const core = new PanelFakeCore()
  core.sessions = [makeSession('77')]
  core.msgDatas = [makeMessage(1)]
  return core
}

async function mountReadyPanel(extra: Omit<Partial<WlChatPanelProps>, 'core'> = {}) {
  const core = makeReadyCore()
  const wrapper = mountPanel(core, extra)
  await vi.waitFor(() => {
    if (!wrapper.text().includes('频道 77')) throw new Error('session list not rendered')
  })
  const composer = wrapper.findComponent(WlChatComposer)
  if (!composer.exists()) throw new Error('composer not mounted')
  return { wrapper, composer, core }
}

describe('WlChatPanel dom contract', () => {
  it('keeps the sidebar and the chat area as the first two children of the root', () => {
    const wrapper = mountPanel(new PanelFakeCore())

    const root = wrapper.element
    expect(root.children).toHaveLength(2)

    const sidebar = root.children[0]
    const chatArea = root.children[1]
    expect(sidebar?.className).toContain('w-80')
    expect(chatArea?.className).toContain('flex-1')

    wrapper.unmount()
  })
})

describe('WlChatPanel shell wiring', () => {
  it('sends the composer text through the core and clears nothing on the shell side', async () => {
    const { wrapper, composer, core } = await mountReadyPanel()

    await composer.vm.$emit('update:modelValue', '你好')
    await composer.vm.$emit('send')
    await vi.waitFor(() => expect(core.weila_sendTextMsg).toHaveBeenCalledTimes(1))
    expect(core.weila_sendTextMsg).toHaveBeenCalledWith(
      '77',
      WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      '你好',
    )

    wrapper.unmount()
  })

  it('follows a beforeSend prop set after mount and emits send-blocked', async () => {
    const { wrapper, composer, core } = await mountReadyPanel()

    await composer.vm.$emit('update:modelValue', '你好')
    await composer.vm.$emit('send')
    await vi.waitFor(() => expect(core.weila_sendTextMsg).toHaveBeenCalledTimes(1))

    await wrapper.setProps({ beforeSend: () => false })
    await composer.vm.$emit('update:modelValue', '第二条')
    await composer.vm.$emit('send')
    await vi.waitFor(() => expect(wrapper.emitted('send-blocked')).toHaveLength(1))
    expect(core.weila_sendTextMsg).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('routes the ptt start through the send gate and reports errors', async () => {
    const { wrapper, composer, core } = await mountReadyPanel({ beforeSend: () => false })

    await composer.vm.$emit('ptt-start')
    await vi.waitFor(() => expect(wrapper.emitted('send-blocked')).toHaveLength(1))
    expect(core.weila_requestTalk).not.toHaveBeenCalled()

    await wrapper.setProps({ beforeSend: undefined })
    core.weila_requestTalk.mockResolvedValueOnce(false)
    await composer.vm.$emit('ptt-start')
    await vi.waitFor(() => expect(wrapper.emitted('ptt-error')).toHaveLength(1))
    expect(core.weila_requestTalk).toHaveBeenCalledTimes(1)

    wrapper.unmount()
  })

  it('emits invalid-sessions-change from the batch resolver', async () => {
    const core = new PanelFakeCore()
    core.sessions = [makeSession('77')]
    core.msgDatas = [makeMessage(1)]
    const wrapper = mountPanel(core, {
      batchResolveSessionProfiles: async (sessions) =>
        new Map(
          sessions.map((session) => [
            `${session.sessionId}_${session.sessionType}`,
            { invalid: true },
          ]),
        ),
    })

    await vi.waitFor(() => {
      const events = wrapper.emitted('invalid-sessions-change')
      if (!events?.length) throw new Error('no invalid-sessions-change yet')
      expect(events.at(-1)?.[0]).toEqual(new Set(['77_1']))
    })

    wrapper.unmount()
  })
})
