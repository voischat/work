import type { WL_IDbMsgData } from '@vois/weila-sdk-core'
import type { EffectScope } from 'vue'
import { effectScope, nextTick, ref, shallowRef, watch } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { WL_IDbMsgDataStatus, WL_IDbMsgDataType } from '@vois/weila-sdk-core'
import { useWeilaMessageListScroll } from './useWeilaMessageListScroll'

function textMessage(msgId: number): WL_IDbMsgData {
  return {
    combo_id: `80001922_18_${msgId}_0`,
    senderId: 1875437,
    sessionId: '80001922',
    sessionType: 18,
    msgId,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
    created: 1794454768 + msgId,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    textData: `message ${msgId}`,
  }
}

const containers: HTMLElement[] = []
const scopes: EffectScope[] = []

function createContainer(): HTMLElement {
  const container = document.createElement('div')
  document.body.appendChild(container)
  containers.push(container)
  return container
}

function addRow(container: HTMLElement, msgId: string): HTMLElement {
  const row = document.createElement('div')
  row.dataset.msgId = msgId
  container.appendChild(row)
  return row
}

function stubLayout(
  el: HTMLElement,
  layout: { scrollTop: number; scrollHeight: number; clientHeight: number },
) {
  Object.defineProperty(el, 'scrollTop', {
    configurable: true,
    writable: true,
    value: layout.scrollTop,
  })
  Object.defineProperty(el, 'scrollHeight', {
    configurable: true,
    value: layout.scrollHeight,
  })
  Object.defineProperty(el, 'clientHeight', {
    configurable: true,
    value: layout.clientHeight,
  })
}

function stubScrollTo(el: HTMLElement): ReturnType<typeof vi.fn> {
  const scrollTo = vi.fn()
  Object.defineProperty(el, 'scrollTo', { configurable: true, value: scrollTo })
  return scrollTo
}

function stubOffsetTop(el: HTMLElement, top: number) {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      top,
      bottom: top,
      left: 0,
      right: 0,
      width: 0,
      height: 0,
      x: 0,
      y: top,
      toJSON: () => ({}),
    }),
  })
}

function renderOnFlush(scope: EffectScope, source: () => unknown, render: () => void) {
  scope.run(() => {
    const stopRenderWatch = watch(
      source,
      () => {
        stopRenderWatch()
        render()
      },
      { flush: 'pre' },
    )
  })
}

function mountScrollPart(initialMessages: WL_IDbMsgData[]) {
  const container = createContainer()
  const containerRef = shallowRef<HTMLElement | null>(container)
  const messages = ref<WL_IDbMsgData[]>([...initialMessages])
  const hasMore = ref(false)
  const loading = ref(false)
  const warning = ref<string | undefined>(undefined)
  const onLoadMore = vi.fn()
  const scrollTo = stubScrollTo(container)
  const scope = effectScope()
  scopes.push(scope)

  let part!: ReturnType<typeof useWeilaMessageListScroll>
  scope.run(() => {
    part = useWeilaMessageListScroll({
      container: containerRef,
      messages: () => messages.value,
      hasMore: () => hasMore.value,
      loading: () => loading.value,
      warning: () => warning.value,
      onLoadMore,
    })
  })

  return { container, messages, hasMore, loading, warning, onLoadMore, scrollTo, scope, part }
}

afterEach(() => {
  for (const scope of scopes.splice(0)) scope.stop()
  for (const container of containers.splice(0)) container.remove()
})

describe('useWeilaMessageListScroll bottom pinning', () => {
  it('pins the first loaded page to the bottom with an instant scroll', async () => {
    const { container, scrollTo, part } = mountScrollPart([textMessage(1)])
    stubLayout(container, { scrollTop: 0, scrollHeight: 900, clientHeight: 400 })

    expect(part.hasLoadedMessages.value).toBe(true)

    await nextTick()

    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ top: 900, behavior: 'instant' })
  })

  it('leaves an empty list unpinned until the first page lands', async () => {
    const { container, scrollTo, messages, part } = mountScrollPart([])
    stubLayout(container, { scrollTop: 0, scrollHeight: 900, clientHeight: 400 })

    await nextTick()

    expect(part.hasLoadedMessages.value).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()

    messages.value = [textMessage(1)]
    await nextTick()
    await nextTick()

    expect(part.hasLoadedMessages.value).toBe(true)
    expect(scrollTo).toHaveBeenCalledWith({ top: 900, behavior: 'instant' })
  })

  it('re-arms first-page pinning after resetScrollState', async () => {
    const { container, scrollTo, messages, part } = mountScrollPart([textMessage(1)])
    stubLayout(container, { scrollTop: 0, scrollHeight: 900, clientHeight: 400 })

    await nextTick()
    scrollTo.mockClear()

    part.resetScrollState()
    expect(part.hasLoadedMessages.value).toBe(false)

    messages.value = [textMessage(1), textMessage(2)]
    await nextTick()
    await nextTick()

    expect(part.hasLoadedMessages.value).toBe(true)
    expect(scrollTo).toHaveBeenCalledWith({ top: 900, behavior: 'instant' })
    expect(scrollTo).toHaveBeenCalledWith({ top: 900, behavior: 'smooth' })
  })
})

describe('useWeilaMessageListScroll follow', () => {
  it('follows new messages while sitting at the bottom', async () => {
    const { container, scrollTo, messages, part } = mountScrollPart([textMessage(1)])

    await nextTick()
    scrollTo.mockClear()

    stubLayout(container, { scrollTop: 500, scrollHeight: 900, clientHeight: 400 })
    part.onScroll()
    expect(part.showScrollButton.value).toBe(false)

    messages.value = [textMessage(1), textMessage(2)]
    await nextTick()
    await nextTick()

    expect(scrollTo).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith({ top: 900, behavior: 'smooth' })
  })

  it('stops following while the scroll button is shown', async () => {
    const { container, scrollTo, messages, part } = mountScrollPart([textMessage(1)])

    await nextTick()
    scrollTo.mockClear()

    stubLayout(container, { scrollTop: 100, scrollHeight: 900, clientHeight: 400 })
    part.onScroll()
    expect(part.showScrollButton.value).toBe(true)

    messages.value = [textMessage(1), textMessage(2)]
    await nextTick()
    await nextTick()

    expect(scrollTo).not.toHaveBeenCalled()
  })
})

describe('useWeilaMessageListScroll scroll button', () => {
  it('shows the button only beyond 100px from the bottom', () => {
    const { container, part } = mountScrollPart([])

    stubLayout(container, { scrollTop: 100, scrollHeight: 900, clientHeight: 400 })
    part.onScroll()
    expect(part.showScrollButton.value).toBe(true)

    stubLayout(container, { scrollTop: 300, scrollHeight: 900, clientHeight: 400 })
    part.onScroll()
    expect(part.showScrollButton.value).toBe(true)

    stubLayout(container, { scrollTop: 400, scrollHeight: 900, clientHeight: 400 })
    part.onScroll()
    expect(part.showScrollButton.value).toBe(false)

    stubLayout(container, { scrollTop: 500, scrollHeight: 900, clientHeight: 400 })
    part.onScroll()
    expect(part.showScrollButton.value).toBe(false)
  })
})

describe('useWeilaMessageListScroll load-more', () => {
  it('requests older pages at or under the 80px threshold only', async () => {
    const { container, part, hasMore, onLoadMore } = mountScrollPart([])
    hasMore.value = true
    addRow(container, '80001922_18_1_0')
    stubLayout(container, { scrollTop: 80, scrollHeight: 0, clientHeight: 0 })

    part.onScroll()
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    await nextTick()

    stubLayout(container, { scrollTop: 81, scrollHeight: 0, clientHeight: 0 })
    part.onScroll()
    await nextTick()

    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('collapses a burst of scroll events into one pending request', async () => {
    const { container, part, hasMore, onLoadMore } = mountScrollPart([])
    hasMore.value = true
    addRow(container, '80001922_18_1_0')
    stubLayout(container, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 })

    part.onScroll()
    part.onScroll()
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    await nextTick()

    part.onScroll()
    expect(onLoadMore).toHaveBeenCalledTimes(2)
  })

  it('skips the request without more pages or while loading', async () => {
    const { container, part, hasMore, loading, onLoadMore } = mountScrollPart([])
    addRow(container, '80001922_18_1_0')
    stubLayout(container, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 })

    part.onScroll()
    expect(onLoadMore).not.toHaveBeenCalled()

    hasMore.value = true
    loading.value = true
    await nextTick()

    part.onScroll()
    expect(onLoadMore).not.toHaveBeenCalled()
  })
})

describe('useWeilaMessageListScroll anchor', () => {
  it('keeps the first row anchored when a page prepends above it', async () => {
    const { container, messages, scope } = mountScrollPart([textMessage(1)])
    const rowA = addRow(container, '80001922_18_1_0')
    stubOffsetTop(container, 0)
    stubOffsetTop(rowA, 50)
    stubLayout(container, { scrollTop: 0, scrollHeight: 900, clientHeight: 400 })

    await nextTick()

    renderOnFlush(
      scope,
      () => messages.value,
      () => {
        const row0 = document.createElement('div')
        row0.dataset.msgId = '80001922_18_0_0'
        container.insertBefore(row0, container.firstChild)
        stubOffsetTop(rowA, 80)
      },
    )

    messages.value = [textMessage(0), textMessage(1)]
    await nextTick()

    expect(container.scrollTop).toBe(30)
  })

  it('leaves scrollTop alone when the anchor row disappears', async () => {
    const { container, messages, scope } = mountScrollPart([textMessage(1)])
    const rowA = addRow(container, '80001922_18_1_0')
    stubOffsetTop(container, 0)
    stubOffsetTop(rowA, 50)
    stubLayout(container, { scrollTop: 100, scrollHeight: 900, clientHeight: 400 })

    await nextTick()

    renderOnFlush(
      scope,
      () => messages.value,
      () => {
        rowA.remove()
        const row0 = document.createElement('div')
        row0.dataset.msgId = '80001922_18_0_0'
        container.appendChild(row0)
      },
    )

    messages.value = [textMessage(0)]
    await nextTick()

    expect(container.scrollTop).toBe(100)
  })
})

describe('useWeilaMessageListScroll loading edge', () => {
  it('retries load-more when the requested page grew the list', async () => {
    const { container, part, hasMore, loading, onLoadMore, scope } = mountScrollPart([
      textMessage(1),
    ])
    hasMore.value = true
    addRow(container, '80001922_18_1_0')
    stubLayout(container, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 })

    await nextTick()
    part.onScroll()
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    loading.value = true
    await nextTick()

    renderOnFlush(
      scope,
      () => loading.value,
      () => {
        const row0 = document.createElement('div')
        row0.dataset.msgId = '80001922_18_0_0'
        container.insertBefore(row0, container.firstChild)
      },
    )

    loading.value = false
    await nextTick()
    await nextTick()

    expect(onLoadMore).toHaveBeenCalledTimes(2)
  })

  it('waits for the next scroll when the requested page did not grow', async () => {
    const { container, part, hasMore, loading, onLoadMore } = mountScrollPart([textMessage(1)])
    hasMore.value = true
    addRow(container, '80001922_18_1_0')
    stubLayout(container, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 })

    await nextTick()
    part.onScroll()
    expect(onLoadMore).toHaveBeenCalledTimes(1)

    loading.value = true
    await nextTick()
    loading.value = false
    await nextTick()
    await nextTick()

    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })

  it('retries load-more when loading falls without a part-issued request', async () => {
    const { container, hasMore, loading, onLoadMore } = mountScrollPart([])
    hasMore.value = true
    addRow(container, '80001922_18_1_0')
    stubLayout(container, { scrollTop: 0, scrollHeight: 0, clientHeight: 0 })

    loading.value = true
    await nextTick()
    loading.value = false
    await nextTick()
    await nextTick()

    expect(onLoadMore).toHaveBeenCalledTimes(1)
  })
})
