<script setup lang="ts">
import { computed, nextTick, ref, watch, watchEffect } from 'vue'

import type { WeilaCore, WL_IDbMsgData, WL_IDbSession } from '@vois/weila-sdk-core'
import type { BatchSessionProfileResolver } from '../../parts'
import SessionList from '../SessionList/SessionList.vue'
import WlMsgList from '../MsgList/WlMsgList.vue'
import WlImagePreview from '../ImagePreview/WlImagePreview.vue'
import WlVideoPreview from '../VideoPreview/WlVideoPreview.vue'
import WlChatComposer from './WlChatComposer.vue'
import {
  resolveMessageSenderInfos,
  useWeilaActiveSession,
  useWeilaAudioPlayback,
  useWeilaChatSend,
  useWeilaChatSessions,
  useWeilaMessageHistory,
  useWeilaPtt,
  useWeilaSessionCrud,
} from '../../parts'
import { useWeilaUiI18n } from '../../i18n'

export type PanelCore = Pick<
  WeilaCore,
  | 'weila_onEvent'
  | 'weila_offEvent'
  | 'weila_getSessionsFromDb'
  | 'weila_getSessions'
  | 'weila_updateSessionProfile'
  | 'weila_getGroupMembers'
  | 'weila_getMsgDatas'
  | 'weila_getUserInfo'
  | 'weila_playSingle'
  | 'weila_stopSingle'
  | 'weila_pauseSingle'
  | 'weila_resumeSingle'
  | 'weila_getSinglePlayProgress'
  | 'weila_setActiveSession'
  | 'weila_clearActiveSession'
  | 'weila_deleteSession'
  | 'weila_sendTextMsg'
  | 'weila_sendPosition'
  | 'weila_sendImage'
  | 'weila_sendFile'
  | 'weila_sendVideo'
  | 'weila_requestTalk'
  | 'weila_releaseTalk'
  | 'getLoginUserInfo'
>

export interface WlChatPanelProps {
  core: PanelCore | null
  currentUserId?: number
  selectedSessionId?: string
  selectedSessionType?: number
  messageListHeight?: string
  batchResolveSessionProfiles?: BatchSessionProfileResolver
  beforeSend?: (session: WL_IDbSession) => boolean | Promise<boolean>
  showForward?: boolean
  canForward?: (msg: WL_IDbMsgData) => boolean
  showWithdraw?: boolean
  canWithdraw?: (msg: WL_IDbMsgData) => boolean
}

const props = withDefaults(defineProps<WlChatPanelProps>(), {
  currentUserId: 0,
  selectedSessionId: '',
  selectedSessionType: undefined,
  messageListHeight: '400px',
  showForward: false,
  canForward: undefined,
  showWithdraw: false,
  canWithdraw: undefined,
})

const { t } = useWeilaUiI18n()

const emit = defineEmits<{
  'update:selectedSessionId': [sessionId: string]
  'update:selectedSessionType': [sessionType: number | undefined]
  'delete-session': [session: WL_IDbSession]
  'trigger-map-picker': []
  'location-click': [
    location: { latitude: number; longitude: number; name: string; address: string },
  ]
  'ptt-error': [payload: { session: WL_IDbSession; error?: unknown }]
  'send-blocked': []
  'invalid-sessions-change': [keys: Set<string>]
  forward: [msg: WL_IDbMsgData]
  withdraw: [msg: WL_IDbMsgData]
}>()

const messageInput = ref('')
const wlMsgListRef = ref<InstanceType<typeof WlMsgList>>()
const previewImage = ref<string | null>(null)
const previewOpen = ref(false)
const previewVideo = ref<string | null>(null)
const previewVideoOpen = ref(false)

const {
  sessions,
  loading: sessionsLoading,
  error: sessionsError,
  refresh: refreshSessions,
  refreshSilently: refreshSessionsSilently,
  invalidSessionKeys,
} = useWeilaChatSessions(
  () => props.core,
  (candidateSessions) =>
    Promise.resolve(props.batchResolveSessionProfiles?.(candidateSessions)).then(
      (resolved) => resolved ?? new Map(),
    ),
)

const selectedSession = computed(() => {
  if (!props.selectedSessionId) return null
  return (
    sessions.value.find((s) => {
      if (s.sessionId !== props.selectedSessionId) return false
      return props.selectedSessionType === undefined || s.sessionType === props.selectedSessionType
    }) ?? null
  )
})

const selectedSessionKey = computed(() => {
  if (!props.selectedSessionId || props.selectedSessionType === undefined) return null
  return `${props.selectedSessionId}_${props.selectedSessionType}`
})

const isSelectedSessionInvalid = computed(() => {
  const key = selectedSessionKey.value
  return key ? invalidSessionKeys.has(key) : false
})

watchEffect(
  () => {
    emit('invalid-sessions-change', new Set(invalidSessionKeys))
  },
  { flush: 'post' },
)

const send = useWeilaChatSend({
  getCore: () => props.core,
  getSession: () => selectedSession.value,
  beforeSend: (session) => (props.beforeSend ? props.beforeSend(session) : true),
  onBlocked: () => emit('send-blocked'),
  onSent: () => nextTick(() => wlMsgListRef.value?.scrollToBottom()),
})

const {
  status: pttStatus,
  start: handlePttStart,
  stop: handlePttStop,
} = useWeilaPtt({
  getCore: () => props.core,
  getSession: () => selectedSession.value,
  beforeStart: () => send.checkSendAllowed(),
  onError: (payload) => emit('ptt-error', payload),
})

useWeilaActiveSession({
  getCore: () => props.core,
  getSession: () => selectedSession.value,
  invalid: () => isSelectedSessionInvalid.value,
})

const { deletingSessionKey, deleteSession } = useWeilaSessionCrud({
  getCore: () => props.core,
  refreshSessions,
  onDeleted: (session) => {
    if (
      selectedSession.value?.sessionId === session.sessionId &&
      selectedSession.value?.sessionType === session.sessionType
    ) {
      emit('update:selectedSessionId', '')
      emit('update:selectedSessionType', undefined)
    }
  },
})

const {
  playingAudioId,
  pausedAudioId,
  playProgressMs,
  realtimePttMessage,
  realtimePttPlaying,
  play: handleAudioPlay,
  pause: handleAudioPause,
  isRealtimePttMessage,
} = useWeilaAudioPlayback({
  getCore: () => props.core,
  onRealtimePttFinished: async () => {
    await loadMore(0)
    await refreshSessionsSilently()
  },
})

const {
  messages,
  senderInfos,
  hasMore,
  loading: messagesLoading,
  error: messagesError,
  loadMore,
} = useWeilaMessageHistory(
  () => props.core,
  () => selectedSession.value ?? undefined,
  {
    shouldAppendMessage: (msg) => !isRealtimePttMessage(msg),
  },
)

const realtimePttTitle = computed(() => {
  const msg = realtimePttMessage.value
  const realtimeSession = msg
    ? sessions.value.find((s) => s.sessionId === msg.sessionId && s.sessionType === msg.sessionType)
    : null

  return (
    realtimeSession?.sessionName ||
    selectedSession.value?.sessionName ||
    realtimePttMessage.value?.sessionId ||
    t('session.unknown')
  )
})

const messageSenderInfos = computed(() =>
  resolveMessageSenderInfos({
    senderInfos: senderInfos.value,
    loginUser: props.core?.getLoginUserInfo?.(),
    session: selectedSession.value,
  }),
)

watch(selectedSession, () => {
  wlMsgListRef.value?.resetScrollState()
})

defineExpose({
  deleteSession,
  sendLocation: send.sendLocation,
})

function handleSelectSession(session: WL_IDbSession) {
  emit('update:selectedSessionId', session.sessionId)
  emit('update:selectedSessionType', session.sessionType)
}

function handleDeleteSession(session: WL_IDbSession) {
  emit('delete-session', session)
}

function openUrl(url: string) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

function handleImageClick(url: string) {
  previewImage.value = url
  previewOpen.value = true
}

function handleVideoClick(url: string) {
  previewVideo.value = url
  previewVideoOpen.value = true
}

function openLocation(location: {
  latitude: number
  longitude: number
  name: string
  address: string
}) {
  emit('location-click', location)
}

function triggerMapPicker() {
  if (!selectedSession.value) return
  emit('trigger-map-picker')
}

function handleEmojiSelect(emoji: string) {
  messageInput.value += emoji
}

async function sendMessage() {
  if (!props.core || !selectedSession.value || !messageInput.value.trim()) return
  if (!(await send.checkSendAllowed())) return
  const text = messageInput.value.trim()
  messageInput.value = ''
  await send.sendText(text)
}

async function handleFilePicked(e: Event, picked: (file: File) => Promise<void>) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || !selectedSession.value) return
  await picked(file)
}

function handleImageSelected(e: Event) {
  return handleFilePicked(e, (file) => send.sendImage(file))
}

function handleFileSelected(e: Event) {
  return handleFilePicked(e, (file) => send.sendFile(file))
}

function handleVideoSelected(e: Event) {
  return handleFilePicked(e, (file) => send.sendVideo(file))
}
</script>

<template>
  <div class="wl-chat-panel flex flex-1 h-full overflow-hidden">
    <div class="w-80 border-r border-wl-border overflow-hidden flex flex-col bg-wl-surface">
      <SessionList
        v-if="core"
        :sessions="sessions"
        :active-session-id="selectedSessionId"
        :active-session-type="selectedSessionType"
        :loading="sessionsLoading"
        :error="sessionsError"
        :deleting-session-key="deletingSessionKey"
        :disabled-session-keys="invalidSessionKeys"
        @select="handleSelectSession"
        @delete="handleDeleteSession"
        @refresh="refreshSessions"
      >
        <template #header-actions>
          <slot name="session-header-actions" />
        </template>
        <template #footer>
          <slot name="session-footer" />
        </template>
      </SessionList>
      <div v-else class="flex items-center justify-center h-full text-wl-text-secondary">
        {{ t('chat.loadingSdk') }}
      </div>
    </div>

    <div class="flex-1 overflow-hidden p-4">
      <div v-if="selectedSession" class="flex h-full flex-col gap-4">
        <div
          v-if="!isSelectedSessionInvalid"
          class="flex flex-none items-center justify-between gap-2"
        >
          <div class="flex min-w-0 items-center gap-1">
            <slot name="session-back" />
            <h2 class="truncate text-lg font-semibold">
              {{ selectedSession.sessionName || selectedSession.sessionId }}
            </h2>
          </div>
          <div class="flex flex-none items-center gap-2">
            <slot name="session-actions" :session="selectedSession" />
          </div>
        </div>

        <div class="relative flex min-h-0 flex-1 flex-col">
          <div
            v-if="realtimePttMessage"
            class="absolute left-3 right-3 top-3 z-10 flex items-center gap-3 rounded-lg border border-wl-accent-border bg-wl-accent-surface px-3 py-2 text-wl-accent-strong shadow-sm backdrop-blur"
          >
            <span class="i-carbon-volume-up-filled size-5 shrink-0" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{{ realtimePttTitle }}</p>
              <p class="text-xs text-wl-accent-text">
                {{
                  realtimePttPlaying ? t('chat.realtimePttPlaying') : t('chat.realtimePttFinishing')
                }}
              </p>
            </div>
            <div class="flex h-6 items-center gap-1">
              <span
                v-for="index in 5"
                :key="index"
                class="wl-realtime-ptt-bar h-2.5 w-1 rounded-full bg-wl-accent"
                :class="{ 'wl-realtime-ptt-bar-paused': !realtimePttPlaying }"
                :style="{ animationDelay: `${index * 90}ms` }"
              />
            </div>
          </div>

          <WlMsgList
            ref="wlMsgListRef"
            class="min-h-0 flex-1 bg-wl-well"
            :messages="messages"
            :current-user-id="currentUserId"
            :sender-infos="messageSenderInfos"
            :has-more="hasMore"
            :loading="messagesLoading"
            :playing-audio-id="playingAudioId"
            :paused-audio-id="pausedAudioId"
            :play-progress-ms="playProgressMs"
            :show-forward="showForward"
            :can-forward="canForward"
            :show-withdraw="showWithdraw"
            :can-withdraw="canWithdraw"
            :warning="
              messagesError?.message ||
              (isSelectedSessionInvalid ? t('chat.sessionUnavailable') : undefined)
            "
            @audio-play="handleAudioPlay"
            @audio-pause="handleAudioPause"
            @load-more="loadMore()"
            @image-click="handleImageClick"
            @file-click="openUrl"
            @video-click="handleVideoClick"
            @location-click="openLocation"
            @forward="emit('forward', $event)"
            @withdraw="emit('withdraw', $event)"
          />
        </div>

        <WlChatComposer
          v-if="!isSelectedSessionInvalid"
          v-model="messageInput"
          :ptt-status="pttStatus"
          class="flex-none"
          @send="sendMessage"
          @emoji-select="handleEmojiSelect"
          @image-selected="handleImageSelected"
          @file-selected="handleFileSelected"
          @video-selected="handleVideoSelected"
          @trigger-map-picker="triggerMapPicker"
          @ptt-start="handlePttStart"
          @ptt-stop="handlePttStop"
        />
      </div>
      <div v-else class="flex h-full items-center justify-center text-wl-text-muted">
        <p>{{ t('chat.selectSession') }}</p>
      </div>
    </div>

    <WlImagePreview v-if="previewImage" v-model:open="previewOpen" :src="previewImage" />
    <WlVideoPreview v-if="previewVideo" v-model:open="previewVideoOpen" :src="previewVideo" />
  </div>
</template>

<style scoped>
.wl-realtime-ptt-bar {
  animation: wl-realtime-ptt-wave 0.9s ease-in-out infinite;
}

.wl-realtime-ptt-bar-paused {
  animation-play-state: paused;
  opacity: 0.45;
}

@keyframes wl-realtime-ptt-wave {
  0%,
  100% {
    transform: scaleY(0.45);
  }

  50% {
    transform: scaleY(1.8);
  }
}
</style>
