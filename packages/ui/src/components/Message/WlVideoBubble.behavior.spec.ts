import type { WL_VideoMsgData } from '@vois/weila-sdk-core'
import { WL_IDbMsgDataStatus, WL_IDbMsgDataType } from '@vois/weila-sdk-core'
import { DOMWrapper, mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import WlVideoBubble from './WlVideoBubble.vue'

const FILE_URL = 'https://cdn.example.com/clip.mp4'
const THUMBNAIL_URL = `${FILE_URL}?x-oss-process=video/snapshot,t_0,f_jpg,m_fast,w_320,ar_auto`

function videoMessage(fileUrl: string = FILE_URL): WL_VideoMsgData {
  return {
    combo_id: '80001922_18_2_0',
    senderId: 1,
    sessionId: '80001922',
    sessionType: 18,
    msgId: 2,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE,
    created: 1794454768,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENT,
    fileInfo: { fileSize: 2048, fileName: 'clip.mp4', fileUrl },
  }
}

describe('WlVideoBubble', () => {
  it('renders the original file URL through the video snapshot process', () => {
    const wrapper = mount(WlVideoBubble, { props: { msg: videoMessage() } })

    expect(wrapper.get('img').attributes('src')).toBe(THUMBNAIL_URL)
  })

  it('replaces a failed poster with a placeholder that still opens the video', async () => {
    const wrapper = mount(WlVideoBubble, { props: { msg: videoMessage() } })
    const poster = wrapper.get('img[alt="video thumbnail"]')
    const media = poster.element.parentElement

    await poster.trigger('error')

    expect(wrapper.find('img').exists()).toBe(false)
    const placeholder = media?.firstElementChild
    expect(placeholder).toBeInstanceOf(HTMLElement)
    if (!(placeholder instanceof HTMLElement))
      throw new Error('video placeholder is not an element')
    expect(placeholder.tagName).toBe('DIV')

    await new DOMWrapper(placeholder).trigger('click')

    expect(wrapper.emitted('click')?.[0]).toEqual([FILE_URL])
  })
})
