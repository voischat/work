import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { cleanup, render } from 'vitest-browser-vue'
import type { WL_IDbMsgData, WL_IDbSession, WL_IDbUserInfo } from '@vois/weila-sdk-core'
import {
  WL_IDbMsgDataStatus,
  WL_IDbMsgDataType,
  WL_IDbSessionStatus,
  WL_IDbSessionType,
} from '@vois/weila-sdk-core'
import WlAudioBubble from '../src/components/Message/WlAudioBubble.vue'
import WlFileBubble from '../src/components/Message/WlFileBubble.vue'
import WlImageBubble from '../src/components/Message/WlImageBubble.vue'
import WlLocationBubble from '../src/components/Message/WlLocationBubble.vue'
import WlServiceBubble from '../src/components/Message/WlServiceBubble.vue'
import WlTextBubble from '../src/components/Message/WlTextBubble.vue'
import WlUnknownBubble from '../src/components/Message/WlUnknownBubble.vue'
import WlVideoBubble from '../src/components/Message/WlVideoBubble.vue'
import WlMsgList from '../src/components/MsgList/WlMsgList.vue'
import WlPttButton from '../src/components/PttButton/WlPttButton.vue'
import SessionList from '../src/components/SessionList/SessionList.vue'
import WlChatComposer from '../src/components/ChatPanel/WlChatComposer.vue'
import '../src/style.css'
import 'floating-vue/dist/style.css'
import 'virtual:uno.css'

declare const visualBaselines: boolean

const sender: WL_IDbUserInfo = {
  userId: 7,
  weilaNum: '70001',
  nick: '王小明',
  avatar: '',
  countryCode: '86',
  email: '',
  phone: '',
  pinyinName: '',
  sex: 1,
  signature: '',
  status: 1,
  userType: 0,
  created: 0,
}

const base = {
  senderId: 7,
  sessionId: '77',
  sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
  created: 1794454768,
  autoReply: 0,
  status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
}

function envelope(msgId: number) {
  return { ...base, combo_id: `77_1_${msgId}_0`, msgId }
}

const textMsg = (msgId: number, textData: string, overrides: Partial<WL_IDbMsgData> = {}) => ({
  ...envelope(msgId),
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
  textData,
  ...overrides,
})

const audioMsg = (msgId: number, frameCount: number, senderId = 7) => ({
  ...envelope(msgId),
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
  audioData: { frameCount },
  senderId,
})

const emojiPng = new URL('../src/components/Emoji/assets/face_1.png', import.meta.url).pathname
const thumbnail = `/@fs${emojiPng}`

function makeSession(overrides: Partial<WL_IDbSession>): WL_IDbSession {
  return {
    combo_id_type: '77_1',
    sessionId: '77',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    sessionName: '频道甲',
    sessionAvatar: '',
    readMsgId: 0,
    lastMsgId: 0,
    latestUpdate: 1794454768,
    status: WL_IDbSessionStatus.SESSION_ACTIVATE,
    ...overrides,
  }
}

function freezeAnimations() {
  const style = document.createElement('style')
  style.textContent =
    '*, *::before, *::after { animation: none !important; transition: none !important; }'
  document.head.appendChild(style)
}

async function waitForImages() {
  await vi.waitFor(() => {
    const pending = [...document.images].filter((image) => !image.complete)
    if (pending.length > 0) throw new Error(`${pending.length} images still loading`)
  })
}

function bubbleFixtures() {
  return {
    sender,
    textOther: textMsg(1, '这是一条收到的文本消息'),
    textSelf: textMsg(2, '这是一条发出的文本消息', { senderId: 42 }),
    audioOther: audioMsg(3, 150),
    audioSelf: audioMsg(4, 400, 42),
    imageOther: {
      ...envelope(5),
      msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE,
      fileInfo: { fileSize: 2048, fileName: 'photo.png', fileUrl: thumbnail },
    },
    videoOther: {
      ...envelope(6),
      msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE,
      fileInfo: {
        fileSize: 4096,
        fileName: 'clip.mp4',
        fileUrl: thumbnail,
        fileThumbnail: thumbnail,
      },
    },
    fileOther: {
      ...envelope(7),
      msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE,
      fileInfo: { fileSize: 88, fileName: '报表.xlsx', fileUrl: '' },
    },
    locationOther: {
      ...envelope(8),
      msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE,
      location: {
        latitude: 31.2,
        longitude: 121.4,
        name: '陆家嘴',
        address: '上海市浦东新区',
      },
    },
    serviceOther: {
      ...envelope(9),
      msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE,
      servicePayload: { type: 'alarm-sos' },
    },
    unknownOther: { ...envelope(10), msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_UNKNOWN_TYPE },
  }
}

async function gallerySelf(component: Component, props: Record<string, unknown>) {
  return render(component, { props })
}

beforeEach(() => {
  document.documentElement.className = ''
  freezeAnimations()
})

afterEach(() => {
  cleanup()
  document.documentElement.className = ''
})

describe.skipIf(!visualBaselines)('sdk component paint', () => {
  it.each(['light', 'dark'] as const)('renders the message bubbles in %s', async (theme) => {
    if (theme === 'dark') document.documentElement.classList.add('dark')

    const screen = await gallerySelf(
      {
        components: {
          WlTextBubble,
          WlAudioBubble,
          WlImageBubble,
          WlVideoBubble,
          WlFileBubble,
          WlLocationBubble,
          WlServiceBubble,
          WlUnknownBubble,
        },
        props: bubbleFixtures(),
        template: `
          <div class="p-6 bg-wl-well space-y-3 w-[420px]">
            <div class="flex justify-start"><WlTextBubble :msg="textOther" :sender="sender" /></div>
            <div class="flex justify-end"><WlTextBubble :msg="textSelf" :is-self="true" /></div>
            <div class="flex justify-start"><WlAudioBubble :msg="audioOther" :sender="sender" /></div>
            <div class="flex justify-end"><WlAudioBubble :msg="audioSelf" :is-self="true" /></div>
            <div class="flex justify-start"><WlImageBubble :msg="imageOther" :sender="sender" /></div>
            <div class="flex justify-start"><WlVideoBubble :msg="videoOther" :sender="sender" /></div>
            <div class="flex justify-start"><WlFileBubble :msg="fileOther" :sender="sender" /></div>
            <div class="flex justify-start"><WlLocationBubble :msg="locationOther" :sender="sender" /></div>
            <div class="flex justify-start"><WlServiceBubble :msg="serviceOther" :sender="sender" /></div>
            <div class="flex justify-start"><WlUnknownBubble :msg="unknownOther" :sender="sender" /></div>
          </div>
        `,
      },
      bubbleFixtures(),
    )

    await expect.element(screen.getByText('这是一条收到的文本消息')).toBeVisible()
    await waitForImages()
    await expect(screen.locator).toMatchScreenshot(`bubbles-${theme}`)
  })

  it.each(['light', 'dark'] as const)('renders the message list in %s', async (theme) => {
    if (theme === 'dark') document.documentElement.classList.add('dark')

    const messages = [
      textMsg(11, '早上好', { senderId: 42 }),
      textMsg(12, '今天设备巡检安排在几点？'),
      textMsg(13, '九点半，记得带检测仪', { senderId: 42 }),
      audioMsg(14, 220),
      textMsg(15, '收到', { senderId: 42 }),
      textMsg(16, '撤回的消息占位', {
        senderId: 42,
        status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_WITHDRAW,
      }),
    ]

    const screen = await gallerySelf(WlMsgList, {
      messages,
      currentUserId: 42,
      senderInfos: new Map([[7, sender]]),
      hasMore: true,
      warning: '加载历史消息失败',
    })

    await expect.element(screen.getByText('今天设备巡检安排在几点？')).toBeVisible()
    await waitForImages()
    await expect(screen.locator).toMatchScreenshot(`list-${theme}`)
  })

  it.each(['light', 'dark'] as const)('renders the session list in %s', async (theme) => {
    if (theme === 'dark') document.documentElement.classList.add('dark')

    const sessions = [
      makeSession({
        sessionId: '77',
        sessionName: '频道甲',
        sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
        lastMsgData: textMsg(21, '最近一条消息'),
        unreadCount: 3,
      }),
      makeSession({
        sessionId: 'g1',
        sessionName: '巡检群',
        sessionType: WL_IDbSessionType.SESSION_GROUP_TYPE,
        latestUpdate: 1794400000,
        extra: { memberCount: 12 },
        lastMsgData: textMsg(22, '群公告已更新'),
      }),
      makeSession({
        sessionId: 'g2',
        sessionName: '失效频道',
        sessionType: WL_IDbSessionType.SESSION_CORP_GROUP_TYPE,
        latestUpdate: 1794300000,
      }),
    ]

    const screen = await gallerySelf(SessionList, {
      sessions,
      activeSessionId: '77',
      activeSessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      disabledSessionKeys: new Set([`g2_${WL_IDbSessionType.SESSION_CORP_GROUP_TYPE}`]),
    })

    await expect.element(screen.getByText('频道甲')).toBeVisible()
    await expect(screen.locator).toMatchScreenshot(`sessions-${theme}`)
  })

  it.each(['light', 'dark'] as const)(
    'renders the composer and the ptt button states in %s',
    async (theme) => {
      if (theme === 'dark') document.documentElement.classList.add('dark')

      const screen = await gallerySelf(
        {
          components: { WlChatComposer, WlPttButton },
          props: { draft: '预填的输入内容' },
          template: `
            <div class="p-6 bg-wl-surface space-y-4 w-[420px]">
              <WlChatComposer v-model="draft" ptt-status="idle" />
              <div class="flex items-center gap-4">
                <WlPttButton status="idle" />
                <WlPttButton status="recording" />
                <WlPttButton status="processing" />
              </div>
            </div>
          `,
        },
        { draft: '预填的输入内容' },
      )

      await expect.element(screen.getByRole('textbox')).toBeVisible()
      await expect(screen.locator).toMatchScreenshot(`composer-${theme}`)
    },
  )
})

describe('audio bubble functional checks', () => {
  it('paints the audio play glyph through the real stylesheet', async () => {
    await render(WlAudioBubble, { props: { msg: audioMsg(20, 150), isSelf: false, sender } })

    const span = document.querySelector<HTMLElement>('.i-carbon-play-filled')
    expect(span).toBeTruthy()
    const style = getComputedStyle(span!)
    expect(style.mask).not.toBe('none')
    expect(style.mask).toContain('data:image/svg+xml')
  })

  it('emits play and pause from the audio bubble click', async () => {
    const idle = await render(WlAudioBubble, {
      props: { msg: audioMsg(20, 150), isSelf: false, sender },
    })
    await idle.locator.click()
    expect(idle.emitted('play')).toHaveLength(1)
    cleanup()

    const playing = await render(WlAudioBubble, {
      props: { msg: audioMsg(20, 150), isSelf: false, sender, playing: true },
    })
    await playing.locator.click()
    expect(playing.emitted('pause')).toHaveLength(1)
  })
})
