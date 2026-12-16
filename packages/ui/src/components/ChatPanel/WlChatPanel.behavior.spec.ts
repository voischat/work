import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import WlChatPanel from './WlChatPanel.vue'

describe('WlChatPanel dom contract', () => {
  it('keeps the sidebar and the chat area as the first two children of the root', () => {
    const wrapper = mount(WlChatPanel, {
      props: { core: null },
    })

    const root = wrapper.element
    expect(root.children).toHaveLength(2)

    const sidebar = root.children[0]
    const chatArea = root.children[1]
    expect(sidebar?.className).toContain('w-80')
    expect(sidebar?.textContent).toContain('正在加载 SDK...')
    expect(chatArea?.className).toContain('flex-1')
    expect(chatArea?.textContent).toContain('请选择一个频道')

    wrapper.unmount()
  })
})
