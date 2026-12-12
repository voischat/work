<script setup lang="ts">
import { ref, useTemplateRef, watch, nextTick } from 'vue'
import type {
  WL_AudioMsgData,
  WL_IDbMsgData,
  WL_IDbUserInfo,
  WL_FileMsgData,
  WL_ImageMsgData,
  WL_LocationMsgData,
  WL_ServiceMsgData,
  WL_TextMsgData,
  WL_VideoMsgData,
} from '@vois/weila-sdk-core'
import { WL_IDbMsgDataStatus, WL_IDbMsgDataType } from '@vois/weila-sdk-core'
import WlAudioBubble from '../Message/WlAudioBubble.vue'
import WlTextBubble from '../Message/WlTextBubble.vue'
import WlImageBubble from '../Message/WlImageBubble.vue'
import WlVideoBubble from '../Message/WlVideoBubble.vue'
import WlLocationBubble from '../Message/WlLocationBubble.vue'
import WlFileBubble from '../Message/WlFileBubble.vue'
import WlServiceBubble from '../Message/WlServiceBubble.vue'
import WlUnknownBubble from '../Message/WlUnknownBubble.vue'
import WlAvatar from '../Avatar/WlAvatar.vue'
import { useWeilaUiI18n } from '../../i18n'
import { formatMsgTime } from '../../utils'

const showScrollButton = ref(false)
const hasLoadedMessages = ref(false)
const { t } = useWeilaUiI18n()

export interface WlMsgListProps {
  messages: WL_IDbMsgData[]
  currentUserId: number
  senderInfos?: Map<number, WL_IDbUserInfo>
  hasMore?: boolean
  loading?: boolean
  playingAudioId?: string | null
  pausedAudioId?: string | null
  playProgressMs?: number | null
  warning?: string
  showForward?: boolean
  canForward?: (msg: WL_IDbMsgData) => boolean
  showWithdraw?: boolean
  canWithdraw?: (msg: WL_IDbMsgData) => boolean
}

const props = withDefaults(defineProps<WlMsgListProps>(), {
  senderInfos: () => new Map(),
  hasMore: false,
  loading: false,
  playingAudioId: null,
  pausedAudioId: null,
  playProgressMs: null,
  warning: '',
  showForward: false,
  canForward: undefined,
  showWithdraw: false,
  canWithdraw: undefined,
})

const emit = defineEmits<{
  'audio-play': [msg: WL_IDbMsgData]
  'audio-pause': [msg: WL_IDbMsgData]
  'load-more': []
  'image-click': [url: string]
  'file-click': [url: string]
  'video-click': [url: string]
  'location-click': [
    location: { latitude: number; longitude: number; name: string; address: string },
  ]
  forward: [msg: WL_IDbMsgData]
  withdraw: [msg: WL_IDbMsgData]
}>()

const listRef = useTemplateRef<HTMLElement>('listRef')

function getSender(msg: WL_IDbMsgData) {
  return props.senderInfos.get(msg.senderId)
}

function getSenderName(msg: WL_IDbMsgData) {
  const sender = getSender(msg)
  return sender?.nick || msg.tag || sender?.weilaNum || String(msg.senderId)
}

function getSenderAvatar(msg: WL_IDbMsgData) {
  return getSender(msg)?.avatar || ''
}

function getSenderLabel(msg: WL_IDbMsgData) {
  const sender = getSender(msg)
  const name = getSenderName(msg)
  const senderId = String(msg.senderId)
  const weilaNum = sender?.weilaNum && sender.weilaNum !== senderId ? sender.weilaNum : ''

  return weilaNum ? `${name} (${weilaNum})` : name
}

function isSelf(msg: WL_IDbMsgData) {
  return msg.senderId === props.currentUserId
}

function getMsgTime(msg: WL_IDbMsgData) {
  return formatMsgTime(msg.created, t)
}

function getStatusIcon(msg: WL_IDbMsgData) {
  if (!isSelf(msg)) return null
  const status = msg.status
  if (status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENDING) return 'sending'
  if (status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_UNSENT) return 'unsent'
  if (status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR) return 'error'
  if (status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ) return 'read'
  if (
    status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENT ||
    status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_NEW
  )
    return 'sent'
  return null
}

const isText = (msg: WL_IDbMsgData): msg is WL_TextMsgData =>
  msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE
const isAudio = (msg: WL_IDbMsgData): msg is WL_AudioMsgData =>
  msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE
const isImage = (msg: WL_IDbMsgData): msg is WL_ImageMsgData =>
  msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE
const isLocation = (msg: WL_IDbMsgData): msg is WL_LocationMsgData =>
  msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE
const isFile = (msg: WL_IDbMsgData): msg is WL_FileMsgData =>
  msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE
const isVideo = (msg: WL_IDbMsgData): msg is WL_VideoMsgData =>
  msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE
const isServicePayload = (msg: WL_IDbMsgData): msg is WL_ServiceMsgData =>
  msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE

const isSupportedForwardType = (msg: WL_IDbMsgData) =>
  isText(msg) || isAudio(msg) || isImage(msg) || isVideo(msg) || isLocation(msg) || isFile(msg)

const isWithdrawMsg = (msg: WL_IDbMsgData) =>
  msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE ||
  msg.status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_WITHDRAW

function canShowForward(msg: WL_IDbMsgData) {
  if (!props.showForward) return false
  if (!isSupportedForwardType(msg) || isWithdrawMsg(msg)) return false
  if (props.canForward) return props.canForward(msg)
  return true
}

function canShowCopy(msg: WL_IDbMsgData) {
  return isText(msg) && !!msg.textData && !isWithdrawMsg(msg)
}

function canShowWithdraw(msg: WL_IDbMsgData) {
  if (!props.showWithdraw || !isSelf(msg)) return false
  if (isWithdrawMsg(msg)) return false
  if (props.canWithdraw) return props.canWithdraw(msg)
  return true
}

const copiedMsgIds = ref<Set<string>>(new Set())

const COPY_FEEDBACK_DURATION = 1500

async function handleCopyText(msg: WL_IDbMsgData) {
  if (!isText(msg) || copiedMsgIds.value.has(msg.combo_id)) return

  try {
    await navigator.clipboard.writeText(msg.textData)
    copiedMsgIds.value.add(msg.combo_id)
    setTimeout(() => {
      copiedMsgIds.value.delete(msg.combo_id)
    }, COPY_FEEDBACK_DURATION)
  } catch (err) {
    console.error('[WlMsgList] Failed to copy text:', err)
  }
}

function isCopied(msg: WL_IDbMsgData) {
  return copiedMsgIds.value.has(msg.combo_id)
}

defineExpose({
  scrollToBottom,
  resetScrollState: () => {
    hasLoadedMessages.value = false
  },
})

function handleImageClick(url: string) {
  emit('image-click', url)
}

function handleFileClick(url: string) {
  emit('file-click', url)
}

function handleVideoClick(url: string) {
  emit('video-click', url)
}

function handleLocationClick(location: {
  latitude: number
  longitude: number
  name: string
  address: string
}) {
  emit('location-click', location)
}

function scrollToBottom(behavior: ScrollBehavior = 'smooth') {
  if (!listRef.value) return
  listRef.value.scrollTo({
    top: listRef.value.scrollHeight,
    behavior,
  })
}

const LOAD_MORE_THRESHOLD = 80

let emitPending = false
let requestedFirstId: string | null | undefined
let anchorEl: HTMLElement | null = null
let anchorTop: number | null = null

function firstMessageRow() {
  return listRef.value?.querySelector<HTMLElement>('[data-msg-id]') ?? null
}

function requestLoadMore() {
  if (!props.hasMore || props.loading || emitPending) return

  requestedFirstId = firstMessageRow()?.dataset.msgId ?? null
  emitPending = true
  emit('load-more')
  nextTick(() => {
    emitPending = false
  })
}

function autoLoadMore() {
  const el = listRef.value
  if (!el || el.scrollTop > LOAD_MORE_THRESHOLD) return
  requestLoadMore()
}

function onScroll() {
  const el = listRef.value
  if (!el) return
  const { scrollTop, scrollHeight, clientHeight } = el
  showScrollButton.value = scrollHeight - scrollTop - clientHeight > 100
  autoLoadMore()
}

watch(
  () => props.messages.length,
  (newLen) => {
    if (newLen === 0 || hasLoadedMessages.value) return
    hasLoadedMessages.value = true
    nextTick(() => scrollToBottom('instant'))
  },
  { immediate: true },
)

watch(
  () => props.messages.at(-1)?.combo_id,
  () => {
    if (!hasLoadedMessages.value || showScrollButton.value) return

    nextTick(() => scrollToBottom())
  },
)

const viewportSources = [() => props.messages, () => props.warning, () => props.loading]

function rowOffset(row: HTMLElement) {
  const el = listRef.value
  if (!el) return null
  return row.getBoundingClientRect().top - el.getBoundingClientRect().top
}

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
    const el = listRef.value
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
  () => props.loading,
  (loading, wasLoading) => {
    if (loading || !wasLoading) return

    const requested = requestedFirstId !== undefined
    const grew = firstMessageRow()?.dataset.msgId !== requestedFirstId
    requestedFirstId = undefined
    if (!requested || grew) nextTick(autoLoadMore)
  },
  { flush: 'post' },
)
</script>

<template>
  <div
    ref="listRef"
    class="flex flex-col h-full bg-(--wl-well) overflow-y-auto px-4 py-3"
    @scroll="onScroll"
  >
    <div
      v-if="warning"
      class="sticky top-0 z-10 mb-2 w-full flex shrink-0 items-center gap-2 rounded-md border border-(--wl-warning-border) bg-(--wl-warning-surface) px-3 py-2 text-(--wl-warning-text) shadow-sm"
    >
      <span class="icon-[carbon--warning-filled] size-5 shrink-0" />
      <span class="flex-1 text-sm">{{ warning }}</span>
      <button
        v-if="hasMore"
        type="button"
        class="shrink-0 text-sm font-medium hover:text-(--wl-warning-text-hover)"
        @click="requestLoadMore"
      >
        {{ t('session.retry') }}
      </button>
    </div>

    <div v-if="loading" class="sticky top-0 z-10 h-0">
      <div
        class="absolute left-1/2 top-2 flex h-7 w-7 -translate-x-1/2 items-center justify-center rounded-full bg-(--wl-overlay-chip) shadow"
      >
        <span
          class="icon-[carbon--rotate] size-4 text-(--wl-text-muted) animate-spin [animation-direction:reverse]"
        />
      </div>
    </div>

    <div
      v-for="msg in messages"
      :key="msg.combo_id"
      :data-msg-id="msg.combo_id"
      class="flex items-start gap-2 py-3 shrink-0"
      :class="[isSelf(msg) ? 'justify-end' : 'justify-start', { 'wl-msg--named': !isSelf(msg) }]"
    >
      <WlAvatar
        v-if="!isSelf(msg)"
        class="wl-msg__avatar"
        :src="getSenderAvatar(msg)"
        :name="getSenderName(msg)"
      />

      <div class="wl-msg__body" :class="isSelf(msg) ? 'wl-msg__body--self' : 'wl-msg__body--other'">
        <div v-if="!isSelf(msg)" class="wl-msg__sender">{{ getSenderLabel(msg) }}</div>
        <div class="wl-msg__bubble-row">
          <span
            v-if="getStatusIcon(msg) === 'sending'"
            class="wl-msg__status icon-[carbon--rotate] animate-spin [animation-direction:reverse] text-(--wl-text-muted)"
          />
          <span
            v-else-if="getStatusIcon(msg) === 'unsent' || getStatusIcon(msg) === 'error'"
            class="wl-msg__status icon-[carbon--warning] text-(--wl-warning-icon)"
          />
          <span
            v-else-if="getStatusIcon(msg) === 'read'"
            class="wl-msg__status icon-[carbon--checkmark] text-(--wl-success)"
          />
          <span
            v-else-if="getStatusIcon(msg) === 'sent'"
            class="wl-msg__status icon-[carbon--checkmark] text-(--wl-text-muted)"
          />

          <div
            v-if="isWithdrawMsg(msg)"
            class="rounded-xl px-3 py-2 text-sm overflow-hidden break-all italic"
            :class="
              isSelf(msg)
                ? 'bg-(--wl-accent) text-(--wl-accent-soft)'
                : 'bg-(--wl-surface) text-(--wl-text-muted)'
            "
          >
            <div>
              {{ isSelf(msg) ? t('message.withdrawnByMe') : t('message.withdrawnByOther') }}
            </div>
          </div>

          <WlTextBubble
            v-else-if="isText(msg)"
            :msg="msg"
            :is-self="isSelf(msg)"
            :sender="getSender(msg)"
          />

          <WlAudioBubble
            v-else-if="isAudio(msg)"
            :msg="msg"
            :is-self="isSelf(msg)"
            :playing="playingAudioId === msg.combo_id"
            :paused="pausedAudioId === msg.combo_id"
            :progress-ms="
              playingAudioId === msg.combo_id || pausedAudioId === msg.combo_id
                ? playProgressMs
                : null
            "
            @play="emit('audio-play', msg)"
            @pause="emit('audio-pause', msg)"
          />

          <WlImageBubble
            v-else-if="isImage(msg)"
            :msg="msg"
            :is-self="isSelf(msg)"
            :sender="getSender(msg)"
            @click="handleImageClick"
          />

          <WlLocationBubble
            v-else-if="isLocation(msg)"
            :msg="msg"
            :is-self="isSelf(msg)"
            :sender="getSender(msg)"
            @click="handleLocationClick"
          />

          <WlFileBubble
            v-else-if="isFile(msg)"
            :msg="msg"
            :is-self="isSelf(msg)"
            :sender="getSender(msg)"
            @click="handleFileClick"
          />

          <WlVideoBubble
            v-else-if="isVideo(msg)"
            :msg="msg"
            :is-self="isSelf(msg)"
            :sender="getSender(msg)"
            @click="handleVideoClick"
          />

          <WlServiceBubble
            v-else-if="isServicePayload(msg)"
            :msg="msg"
            :is-self="isSelf(msg)"
            :sender="getSender(msg)"
            @image-click="handleImageClick"
            @location-click="handleLocationClick"
          />

          <WlUnknownBubble v-else :msg="msg" :is-self="isSelf(msg)" :sender="getSender(msg)" />
        </div>

        <div class="wl-msg__meta" :class="isSelf(msg) ? 'flex-row-reverse' : 'flex-row'">
          <span class="shrink-0">{{ getMsgTime(msg) }}</span>
          <button
            v-if="canShowWithdraw(msg)"
            type="button"
            class="shrink-0 w-7 h-7 flex items-center justify-center rounded-full text-(--wl-text-muted) hover:text-(--wl-text-hover) transition-colors"
            :title="t('message.withdraw')"
            @click.stop="emit('withdraw', msg)"
          >
            <span class="icon-[carbon--undo] size-4" />
          </button>
          <button
            v-if="canShowForward(msg)"
            type="button"
            class="shrink-0 w-7 h-7 flex items-center justify-center rounded-full text-(--wl-text-muted) hover:text-(--wl-text-hover) transition-colors"
            :title="t('message.forward')"
            @click.stop="emit('forward', msg)"
          >
            <span class="icon-[carbon--share] size-4" />
          </button>
          <button
            v-if="canShowCopy(msg)"
            type="button"
            class="shrink-0 w-7 h-7 flex items-center justify-center rounded-full text-(--wl-text-muted) hover:text-(--wl-text-hover) transition-colors"
            :class="{ 'text-(--wl-success)': isCopied(msg) }"
            :title="t('message.copy')"
            @click.stop="handleCopyText(msg)"
          >
            <span
              :class="
                isCopied(msg) ? 'icon-[carbon--checkmark] size-4' : 'icon-[carbon--copy] size-4'
              "
            />
          </button>
        </div>
      </div>

      <WlAvatar v-if="isSelf(msg)" :src="getSenderAvatar(msg)" :name="getSenderName(msg)" />
    </div>

    <button
      v-if="showScrollButton"
      class="absolute bottom-4 right-4 w-10 h-10 bg-(--wl-accent) text-(--wl-on-accent) rounded-full shadow-lg flex items-center justify-center hover:bg-(--wl-accent-hover)"
      @click="() => scrollToBottom()"
    >
      ↓
    </button>
  </div>
</template>

<style scoped>
.wl-msg__body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 70%;
}

.wl-msg__body--self {
  align-items: flex-end;
}

.wl-msg__body--other {
  align-items: flex-start;
}

.wl-msg--named {
  --wl-msg-name-height: 20px;
}

.wl-msg--named > .wl-msg__avatar {
  margin-top: var(--wl-msg-name-height);
}

.wl-msg__sender {
  flex: none;
  overflow: hidden;
  max-width: 100%;
  height: var(--wl-msg-name-height);
  font-size: 12px;
  line-height: 16px;
  color: var(--wl-text-secondary);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.wl-msg__bubble-row {
  display: flex;
  align-items: flex-end;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
}

.wl-msg__bubble-row > * {
  min-width: 0;
}

.wl-msg__status {
  flex: none;
  margin-bottom: 12px;
  font-size: 12px;
  line-height: 1;
}

.wl-msg__meta {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  min-width: 0;
  max-width: 100%;
  height: 28px;
  font-size: 12px;
  line-height: 16px;
  color: var(--wl-text-secondary);
  white-space: nowrap;
  opacity: 1;
  transition: opacity 120ms ease-out;
}

@media (hover: hover) and (pointer: fine) and (min-width: 768px) {
  .wl-msg__meta {
    opacity: 0;
  }

  .wl-msg__body:hover .wl-msg__meta,
  .wl-msg__body:focus-within .wl-msg__meta {
    opacity: 1;
  }
}
</style>
