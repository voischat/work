import { nextTick, ref, watch } from 'vue'
import type { Ref } from 'vue'
import type { WL_IDbMsgData } from '@vois/weila-sdk-core'

const LOAD_MORE_THRESHOLD = 80
const SCROLL_BUTTON_OFFSET = 100

export interface UseWeilaMessageListScrollOptions {
  container: Ref<HTMLElement | null>
  messages: () => readonly WL_IDbMsgData[]
  hasMore: () => boolean
  loading: () => boolean
  warning: () => string | undefined
  onLoadMore: () => void
}

export function useWeilaMessageListScroll({
  container,
  messages,
  hasMore,
  loading,
  warning,
  onLoadMore,
}: UseWeilaMessageListScrollOptions) {
  const showScrollButton = ref(false)
  const hasLoadedMessages = ref(false)

  let emitPending = false
  let requestedFirstId: string | null | undefined
  let anchorEl: HTMLElement | null = null
  let anchorTop: number | null = null

  function firstMessageRow() {
    return container.value?.querySelector<HTMLElement>('[data-msg-id]') ?? null
  }

  function rowOffset(row: HTMLElement) {
    const el = container.value
    if (!el) return null
    return row.getBoundingClientRect().top - el.getBoundingClientRect().top
  }

  function scrollToBottom(behavior: ScrollBehavior = 'smooth') {
    const el = container.value
    if (!el) return
    el.scrollTo({
      top: el.scrollHeight,
      behavior,
    })
  }

  function resetScrollState() {
    hasLoadedMessages.value = false
  }

  function requestLoadMore() {
    if (!hasMore() || loading() || emitPending) return

    requestedFirstId = firstMessageRow()?.dataset.msgId ?? null
    emitPending = true
    onLoadMore()
    void nextTick(() => {
      emitPending = false
    })
  }

  function autoLoadMore() {
    const el = container.value
    if (!el || el.scrollTop > LOAD_MORE_THRESHOLD) return
    requestLoadMore()
  }

  function onScroll() {
    const el = container.value
    if (!el) return
    const { scrollTop, scrollHeight, clientHeight } = el
    showScrollButton.value = scrollHeight - scrollTop - clientHeight > SCROLL_BUTTON_OFFSET
    autoLoadMore()
  }

  watch(
    () => messages().length,
    (newLen) => {
      if (newLen === 0 || hasLoadedMessages.value) return
      hasLoadedMessages.value = true
      void nextTick(() => scrollToBottom('instant'))
    },
    { immediate: true },
  )

  watch(
    () => messages().at(-1)?.combo_id,
    () => {
      if (!hasLoadedMessages.value || showScrollButton.value) return

      void nextTick(() => scrollToBottom())
    },
  )

  const viewportSources = [messages, warning, loading]

  watch(
    viewportSources,
    () => {
      anchorEl = firstMessageRow()
      anchorTop = anchorEl ? rowOffset(anchorEl) : null
    },
    { flush: 'pre' },
  )

  watch(
    viewportSources,
    () => {
      const el = container.value
      const offset = anchorEl?.isConnected ? rowOffset(anchorEl) : null
      if (el && anchorTop != null && offset != null) {
        el.scrollTop += offset - anchorTop
      }
      anchorEl = null
      anchorTop = null
    },
    { flush: 'post' },
  )

  watch(
    loading,
    (isLoading, wasLoading) => {
      if (isLoading || !wasLoading) return

      const requested = requestedFirstId !== undefined
      const grew = firstMessageRow()?.dataset.msgId !== requestedFirstId
      requestedFirstId = undefined
      if (!requested || grew) void nextTick(autoLoadMore)
    },
    { flush: 'post' },
  )

  return {
    showScrollButton,
    hasLoadedMessages,
    onScroll,
    requestLoadMore,
    scrollToBottom,
    resetScrollState,
  }
}
