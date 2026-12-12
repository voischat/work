<script setup lang="ts">
import type { WL_IDbLocationShared, WL_IDbMsgData, WL_IDbSession } from '@vois/weila-sdk-core'
import type { BatchSessionProfileResolver } from '@vois/weila-sdk-ui'
import type { SessionSelectPayload } from './components/ChatSessionPickerModal.vue'
import type { Member } from '~/types/api'
import { useQuery } from '@tanstack/vue-query'
import { Resizable, ResizableHandle, ResizablePanel } from '@ui-sdk/vue/resizable'
import { isGroupSessionType, isIndividualSessionType, WL_IDbMsgDataType } from '@vois/weila-sdk-core'
import { WlChatPanel } from '@vois/weila-sdk-ui'
import { storeToRefs } from 'pinia'
import { computed, defineAsyncComponent, h, onMounted, reactive, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { fetchWeilaQuery } from '~/composables/useWeilaFetch'
import { useAuthStore } from '~/stores/auth'
import { useSelfInfoStore } from '~/stores/selfInfo'
import { useWeilaStore } from '~/stores/weila'
import ChatLauncher from './components/ChatLauncher.vue'
import ChatSessionPickerModal from './components/ChatSessionPickerModal.vue'
import '@vois/weila-sdk-ui/index.css'

const MapPicker = defineAsyncComponent(() => import('~/components/MapPicker.vue'))
const LocationViewer = defineAsyncComponent(() => import('~/components/LocationViewer.vue'))
const RealtimeLocationPanel = defineAsyncComponent(() => import('~/components/RealtimeLocationPanel.vue'))

definePage({
  path: '/workbench/message',
  name: '/workbench/message',
  meta: {
    name: 'submenu.chat',
  },
})

const { t } = useI18n()
const route = useRoute()
const router = useRouter()

const weilaStore = useWeilaStore()
const { core: weilaCore, userInfo } = storeToRefs(weilaStore)
const authStore = useAuthStore()

type SdkInitState = 'initializing' | 'ready' | 'missing-credentials' | 'login-failed'
const sdkInitState = shallowRef<SdkInitState>('initializing')

async function initSdk() {
  if (weilaCore.value && userInfo.value) {
    sdkInitState.value = 'ready'
    return weilaCore.value
  }

  sdkInitState.value = 'initializing'
  const loggedIn = await weilaStore.autoLogin()
  if (loggedIn && weilaCore.value && userInfo.value) {
    sdkInitState.value = 'ready'
    return weilaCore.value
  }

  if (weilaStore.autoLoginError)
    console.warn('[WorkbenchChat] SDK auto login failed:', weilaStore.autoLoginError)
  sdkInitState.value = weilaStore.hasSavedCredentials ? 'login-failed' : 'missing-credentials'
  return null
}

async function relogin() {
  await weilaStore.logout()
  await authStore.logout()
}

onMounted(() => {
  void initSdk()
})

const currentUserId = computed(() => userInfo.value?.userId ?? 0)
const selfInfoStore = useSelfInfoStore()
const selfUserId = computed(() => Number(selfInfoStore.selfInfo?.user_id) || currentUserId.value || 0)

function parseSessionType(value: unknown) {
  if (typeof value !== 'string')
    return undefined

  const sessionType = Number(value)
  return Number.isFinite(sessionType)
    ? sessionType
    : undefined
}

const selectedSessionId = shallowRef(typeof route.query.sessionId === 'string'
  ? route.query.sessionId
  : '')
const selectedSessionType = shallowRef<number | undefined>(parseSessionType(route.query.sessionType))
const chatPanelRef = shallowRef<InstanceType<typeof WlChatPanel>>()
const mapPickerRef = shallowRef<{ captureImage: () => Promise<File> }>()
const pendingDeleteSession = shallowRef<WL_IDbSession>()
const isDeleteSessionModalOpen = shallowRef(false)
const isDeletingSession = shallowRef(false)
const isLocationPickerOpen = shallowRef(false)
const isSendingLocation = shallowRef(false)
const isLocationModalOpen = shallowRef(false)
const displayedLocation = shallowRef<{ latitude: number, longitude: number, name: string, address: string }>()
const showLocationPanel = shallowRef(false)
const showGroupSettingsPanel = shallowRef(false)
const hasSelectedSession = computed(() => Boolean(selectedSessionId.value) && selectedSessionType.value !== undefined)

function backToList() {
  selectedSessionId.value = ''
  selectedSessionType.value = undefined
  showLocationPanel.value = false
  showGroupSettingsPanel.value = false
}

function handlePageBack() {
  if (hasSelectedSession.value) {
    backToList()
    return
  }
  router.back()
}
const isForwardPickerOpen = shallowRef(false)
const forwardingMsg = shallowRef<WL_IDbMsgData>()
const isForwarding = shallowRef(false)
const realtimeLocationPanelId = computed(() => {
  const id = Number(selectedSessionId.value)
  return Number.isFinite(id) && id > 0
    ? id
    : undefined
})
const realtimeLocationPanelType = computed(() => {
  const sessionType = selectedSessionType.value
  if (sessionType === undefined)
    return 'group'
  return isIndividualSessionType(sessionType)
    ? 'individual'
    : 'group'
})
const selectedGroupId = computed(() => {
  if (selectedSessionType.value === undefined || !isGroupSessionType(selectedSessionType.value))
    return undefined
  const id = Number(selectedSessionId.value)
  return Number.isFinite(id) && id > 0
    ? id
    : undefined
})

const chatLayout = shallowRef<number[]>([100])

function onLayoutChange(layout: number[]) {
  Object.assign(window, {
    __layout: layout,
    __layoutType: Array.isArray(layout),
  })
  chatLayout.value = layout
}

function syncChatLayout() {
  const sideCount = (showLocationPanel.value ? 1 : 0)
    + (showGroupSettingsPanel.value && selectedGroupId.value !== undefined
      ? 1
      : 0)
  if (sideCount === 0)
    chatLayout.value = [100]
  else if (sideCount === 1)
    chatLayout.value = [72, 28]
  else
    chatLayout.value = [48, 26, 26]
}

watch([showLocationPanel, showGroupSettingsPanel, selectedGroupId], syncChatLayout, { immediate: true })

interface CorpSessionItem {
  id: number
  type: number
  name: string
  avatar: string
  user_count: number
}

function isResolvableSessionType(sessionType: number): boolean {
  return isIndividualSessionType(sessionType) || isGroupSessionType(sessionType)
}

const invalidSessionKeys = reactive(new Set<string>())

const selectedSessionKey = computed(() => {
  if (!selectedSessionId.value || selectedSessionType.value === undefined)
    return null
  return `${selectedSessionId.value}_${selectedSessionType.value}`
})

const isSelectedSessionUnavailable = computed(() => {
  const key = selectedSessionKey.value
  return key
    ? invalidSessionKeys.has(key)
    : false
})

const batchResolveSessionProfiles: BatchSessionProfileResolver = async (sessions) => {
  const profileMap = new Map<string, { sessionName?: string, sessionAvatar?: string, memberCount?: number, invalid?: boolean }>()

  const requestSessions = sessions
    .filter(s => isResolvableSessionType(s.sessionType))
    .map((s) => {
      const id = Number(s.sessionId)
      return { id, type: s.sessionType }
    })
    .filter(s => Number.isFinite(s.id) && s.id > 0)

  if (requestSessions.length === 0)
    return profileMap

  try {
    const res = await fetchWeilaQuery<CorpSessionItem[] | { sessions?: CorpSessionItem[] }>('corp/session/get-sessions', {
      body: { sessions: requestSessions },
      method: 'POST',
    })

    if (!Array.isArray(res) && (!res || !('sessions' in res))) {
      console.warn('[workbench/message] get-sessions returned unexpected response:', res)
      return profileMap
    }

    const returnedItems = Array.isArray(res)
      ? res
      : res.sessions ?? []

    const returnedMap = new Map<string, CorpSessionItem>()
    for (const item of returnedItems)
      returnedMap.set(`${item.id}_${item.type}`, item)

    for (const session of sessions) {
      if (!isResolvableSessionType(session.sessionType))
        continue

      const key = `${session.sessionId}_${session.sessionType}`
      const item = returnedMap.get(key)
      if (!item) {
        profileMap.set(key, { invalid: true })
      }
      else {
        profileMap.set(key, {
          sessionName: item.name,
          sessionAvatar: item.avatar,
          memberCount: item.user_count,
        })
      }
    }
  }
  catch (error) {
    console.warn('[workbench/message] batch resolve session profiles failed:', error)
  }

  return profileMap
}

function handleInvalidSessionsChange(keys: Set<string>) {
  invalidSessionKeys.clear()
  for (const key of keys)
    invalidSessionKeys.add(key)
}

const { data: isInSelectedGroup } = useQuery<boolean>({
  enabled: computed(() => Boolean(selfUserId.value && selectedGroupId.value && !isSelectedSessionUnavailable.value)),
  queryKey: [
    'corp/group/get-group-all-member/self-membership',
    selectedGroupId,
    selfUserId,
    isSelectedSessionUnavailable,
  ],
  queryFn: async () => {
    const groupId = selectedGroupId.value
    if (!groupId || isSelectedSessionUnavailable.value)
      return false

    const members = await fetchWeilaQuery<Member[]>('corp/group/get-group-all-member', {
      body: { group_id: groupId },
      method: 'POST',
    })

    return members.some(member => Number(member.user_id) === selfUserId.value)
  },
  refetchOnWindowFocus: false,
})

async function beforeSend(session: WL_IDbSession): Promise<boolean> {
  if (isSelectedSessionUnavailable.value)
    return false
  if (!isGroupSessionType(session.sessionType) || !selectedGroupId.value)
    return true
  return isInSelectedGroup.value !== false
}

function handleSendBlocked() {
  if (isSelectedSessionUnavailable.value) {
    toast.warning(t('chat.session-unavailable'))
    return
  }
  toast.warning(t('chat.not-in-group'))
}

interface MapPickerValue {
  lon: number
  lat: number
  Address?: string
  province?: string
  city?: string
  district?: string
  township?: string
}

const pendingDeleteSessionName = computed(() => {
  return pendingDeleteSession.value?.sessionName || pendingDeleteSession.value?.sessionId || ''
})

watch(
  () => route.query.sessionId,
  (sessionId) => {
    selectedSessionId.value = typeof sessionId === 'string'
      ? sessionId
      : ''
  },
)

watch(
  () => route.query.sessionType,
  (sessionType) => {
    selectedSessionType.value = parseSessionType(sessionType)
  },
)

async function ensureSelectedSession() {
  const core = weilaCore.value
  const sessionId = selectedSessionId.value
  const sessionType = selectedSessionType.value
  if (!core || !sessionId || sessionType === undefined)
    return
  if (!userInfo.value)
    return

  if (core.weila_getSession(sessionId, sessionType))
    return

  await core.weila_startNewSession(sessionId, sessionType, {
    ...(typeof route.query.sessionName === 'string' && { sessionName: route.query.sessionName }),
    ...(typeof route.query.sessionAvatar === 'string' && { sessionAvatar: route.query.sessionAvatar }),
  })
}

watch([selectedSessionId, selectedSessionType], ([sessionId, sessionType]) => {
  showLocationPanel.value = false
  showGroupSettingsPanel.value = false

  if (route.query.sessionId === sessionId && parseSessionType(route.query.sessionType) === sessionType)
    return

  void router.replace({
    query: {
      ...route.query,
      sessionId: sessionId || undefined,
      sessionType: sessionId && sessionType !== undefined
        ? String(sessionType)
        : undefined,
    },
  })
})

watch(
  [
    weilaCore,
    userInfo,
    selectedSessionId,
    selectedSessionType,
  ],
  () => {
    void ensureSelectedSession()
  },
  { immediate: true },
)

function handleDeleteSessionRequest(session: WL_IDbSession) {
  pendingDeleteSession.value = session
  isDeleteSessionModalOpen.value = true
}

function handleCancelDeleteSession() {
  if (isDeletingSession.value)
    return

  isDeleteSessionModalOpen.value = false
  pendingDeleteSession.value = undefined
}

async function handleConfirmDeleteSession() {
  if (!pendingDeleteSession.value || isDeletingSession.value)
    return

  isDeletingSession.value = true

  try {
    const success = await chatPanelRef.value?.deleteSession(pendingDeleteSession.value)
    if (!success)
      return

    toast.success(t('chat.delete-session.success'))
    isDeleteSessionModalOpen.value = false
    pendingDeleteSession.value = undefined
  }
  finally {
    isDeletingSession.value = false
  }
}

function openLocationPicker() {
  isLocationPickerOpen.value = true
}

function canvasToPngFile(canvas: HTMLCanvasElement, fileName: string): Promise<File> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('生成位置图片失败'))
        return
      }

      resolve(new File([blob], fileName, { type: 'image/png' }))
    }, 'image/png')
  })
}

async function createFallbackLocationImageFile() {
  const width = 400
  const height = 200
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')
  if (!ctx)
    throw new Error('当前浏览器不支持 Canvas')

  ctx.fillStyle = '#e8f1ef'
  ctx.fillRect(0, 0, width, height)

  ctx.strokeStyle = '#d6e3df'
  ctx.lineWidth = 1
  for (let x = -40; x < width + 40; x += 48) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 70, height)
    ctx.stroke()
  }
  for (let y = 20; y < height; y += 42) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(width, y - 34)
    ctx.stroke()
  }

  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 14
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(-20, 148)
  ctx.bezierCurveTo(80, 118, 150, 170, 250, 116)
  ctx.bezierCurveTo(305, 86, 342, 104, 420, 68)
  ctx.stroke()

  ctx.strokeStyle = '#cfdcd8'
  ctx.lineWidth = 2
  ctx.stroke()

  const pinX = width / 2
  const pinY = 80
  ctx.fillStyle = '#1677ff'
  ctx.beginPath()
  ctx.arc(pinX, pinY - 18, 18, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(pinX - 12, pinY - 4)
  ctx.lineTo(pinX, pinY + 24)
  ctx.lineTo(pinX + 12, pinY - 4)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.arc(pinX, pinY - 18, 7, 0, Math.PI * 2)
  ctx.fill()

  return canvasToPngFile(canvas, `location-${Date.now()}.png`)
}

async function createLocationImageFile() {
  try {
    if (!mapPickerRef.value)
      throw new Error('Missing map picker ref')

    return await mapPickerRef.value.captureImage()
  }
  catch (err) {
    console.warn('[WorkbenchChat] Failed to capture map DOM, fallback to canvas:', err)
    return createFallbackLocationImageFile()
  }
}

async function handleLocationPicked(value: MapPickerValue) {
  if (isSendingLocation.value)
    return

  const core = weilaCore.value
  const sessionId = selectedSessionId.value
  const sessionType = selectedSessionType.value
  if (!core || !sessionId || sessionType === undefined) {
    toast.error('请先选择频道')
    return
  }

  isSendingLocation.value = true

  const address = value.Address || [
    value.province,
    value.city,
    value.district,
    value.township,
  ].filter(Boolean).join('')
  const locationName = address || '位置'

  try {
    const imageFile = await createLocationImageFile()
    const mapUrl = await core.weila_uploadImageCache(sessionId, sessionType, imageFile)
    const location: WL_IDbLocationShared = {
      locationType: 'gcj02',
      latitude: value.lat,
      longitude: value.lon,
      name: locationName,
      address: address || '位置',
      mapUrl,
    }

    const success = await chatPanelRef.value?.sendLocation(location)
    if (!success)
      return

    toast.success('位置已发送')
    isLocationPickerOpen.value = false
  }
  catch (err) {
    console.error('[WorkbenchChat] Failed to upload location image:', err)
    toast.error('位置图片上传失败')
  }
  finally {
    isSendingLocation.value = false
  }
}

function handleShowLocation(location: { latitude: number, longitude: number, name: string, address: string }) {
  displayedLocation.value = location
  isLocationModalOpen.value = true
}

function handleGroupSettingsSuccess() {
  weilaCore.value?.weila_refreshSessionList()
}

function handlePttError(payload: { session: WL_IDbSession, error?: unknown }) {
  console.warn('[WorkbenchChat] Failed to start PTT:', payload)
  toast.error('无法开始语音对讲，请稍后重试')
}

async function urlToFile(url: string, fileName?: string): Promise<File> {
  const response = await fetch(url)
  if (!response.ok)
    throw new Error(`下载文件失败: ${response.status} ${response.statusText}`)

  const blob = await response.blob()
  const finalFileName = fileName || url.split('/').pop() || 'file'
  return new File([blob], finalFileName, { type: blob.type || 'application/octet-stream' })
}

async function forwardMessageContent(msg: WL_IDbMsgData, target: SessionSelectPayload) {
  const core = weilaCore.value
  if (!core)
    throw new Error('SDK 未初始化')

  const { sessionId, sessionType } = target

  switch (msg.msgType) {
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE:
      return core.weila_sendTextMsg(sessionId, sessionType, msg.textData)

    case WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE: {
      if (msg.audioData.data && msg.audioData.data.length > 0) {
        return core.weila_sendAudioMsgByData(sessionId, sessionType, msg.audioData)
      }
      if (!msg.audioData.audioUrl)
        throw new Error('该音频不支持转发')
      return core.weila_sendAudioMsg(sessionId, sessionType, msg.audioData.audioUrl, msg.audioData.frameCount)
    }

    case WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE: {
      const url = msg.fileInfo.fileUrl
      if (!url)
        throw new Error('图片链接不存在')
      const file = await urlToFile(url, msg.fileInfo.fileName)
      return core.weila_sendImage(sessionId, sessionType, file.name, file)
    }

    case WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE: {
      const url = msg.fileInfo.fileUrl
      if (!url)
        throw new Error('视频链接不存在')
      const file = await urlToFile(url, msg.fileInfo.fileName)
      return core.weila_sendVideo(sessionId, sessionType, file.name, file)
    }

    case WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE: {
      const url = msg.fileInfo.fileUrl
      if (!url)
        throw new Error('文件链接不存在')
      const file = await urlToFile(url, msg.fileInfo.fileName)
      return core.weila_sendFile(sessionId, sessionType, file.name, file)
    }

    case WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE:
      return core.weila_sendPosition(sessionId, sessionType, msg.location)

    default:
      throw new Error(`不支持转发的消息类型: ${msg.msgType}`)
  }
}

async function handleWithdraw(msg: WL_IDbMsgData) {
  const core = weilaCore.value
  if (!core)
    return

  try {
    await core.weila_withdrawMsg(msg.sessionId, msg.sessionType, msg.msgId)
    toast.success('撤回成功')
  }
  catch (err) {
    console.error('[WorkbenchChat] Withdraw failed:', err)
    toast.error('撤回失败')
  }
}

const ONE_HOUR_SECONDS = 3600
const ONE_DAY_SECONDS = 86400

function canForward(msg: WL_IDbMsgData) {
  if (msg.msgType !== WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE)
    return true
  return (Date.now() / 1000 - msg.created) <= ONE_DAY_SECONDS
}

function canWithdraw(msg: WL_IDbMsgData) {
  return (Date.now() / 1000 - msg.created) <= ONE_HOUR_SECONDS
}

function handleForward(msg: WL_IDbMsgData) {
  forwardingMsg.value = msg
  isForwardPickerOpen.value = true
}

async function handleForwardTargetSelect(target: SessionSelectPayload) {
  if (isForwarding.value || !forwardingMsg.value)
    return

  const core = weilaCore.value
  if (!core)
    return

  isForwarding.value = true

  try {
    await core.weila_startNewSession(target.sessionId, target.sessionType, {
      ...(target.sessionName !== undefined && { sessionName: target.sessionName }),
      ...(target.sessionAvatar !== undefined && { sessionAvatar: target.sessionAvatar }),
      ...(target.memberCount !== undefined && { memberCount: target.memberCount }),
    })

    await forwardMessageContent(forwardingMsg.value, target)

    isForwardPickerOpen.value = false
    forwardingMsg.value = undefined

    toast.success({
      content: () => h('div', { class: 'flex items-center gap-1' }, [
        h('span', '转发成功，'),
        h('a', {
          class: 'text-[var(--ui-color-primary)] hover:text-[var(--ui-color-primary-hover)] hover:underline cursor-pointer',
          href: 'javascript:;',
          onClick: (e: Event) => {
            e.preventDefault()
            void router.push({
              path: '/workbench/message',
              query: {
                sessionId: target.sessionId,
                sessionType: String(target.sessionType),
                sessionName: target.sessionName,
                sessionAvatar: target.sessionAvatar,
              },
            })
          },
        }, '点击前往'),
      ]),
    })
  }
  catch (err) {
    console.error('[WorkbenchChat] Forward failed:', err)
    toast.error('转发失败')
  }
  finally {
    isForwarding.value = false
  }
}
</script>

<template>
  <UiPageHeader :title="$t($route.meta.name || '')" flush @back="handlePageBack">
    <div h-full>
      <div v-if="sdkInitState === 'initializing'" class="chat-skeleton flex h-full" aria-busy="true">
        <span class="sr-only">{{ t('chat.sdk-loading') }}</span>
        <div class="w-[280px] flex-none border-r border-[var(--ui-color-border-2)] p-3 max-md:hidden">
          <UiSkeleton :animation="true">
            <UiSkeletonLine v-for="index in 8" :key="index" :rows="2" :widths="['72%', '48%']" />
          </UiSkeleton>
        </div>
        <div class="min-w-0 flex-1 p-4">
          <UiSkeleton :animation="true">
            <UiSkeletonLine :rows="1" :widths="['32%']" />
            <UiSkeletonLine :rows="3" :widths="['64%', '48%', '56%']" />
            <UiSkeletonLine :rows="2" :widths="['52%', '40%']" />
          </UiSkeleton>
        </div>
      </div>
      <div v-else-if="sdkInitState === 'missing-credentials'" class="flex flex-col items-center justify-center h-full gap-3 text-[var(--ui-color-text-3)]">
        <span>{{ t('chat.sdk-missing-credentials') }}</span>
        <UiButton variant="primary" @click="relogin">
          {{ t('chat.sdk-relogin') }}
        </UiButton>
      </div>
      <div v-else-if="sdkInitState === 'login-failed'" class="flex flex-col items-center justify-center h-full gap-3 text-[var(--ui-color-text-3)]">
        <span>{{ t('chat.sdk-login-failed') }}</span>
        <div class="flex gap-2">
          <UiButton variant="primary" @click="initSdk">
            {{ t('chat.sdk-retry') }}
          </UiButton>
          <UiButton @click="relogin">
            {{ t('chat.sdk-relogin') }}
          </UiButton>
        </div>
      </div>
      <div v-else-if="weilaCore && userInfo" class="relative h-full">
        <div v-if="isSelectedSessionUnavailable" class="chat-mobile-invalid-bar md:hidden">
          <span class="truncate">{{ t('chat.session-unavailable') }}</span>
        </div>
        <Resizable :layout="chatLayout" class="chat-layout h-full" @layout-change="onLayoutChange">
          <ResizablePanel id="chat" class="chat-pane min-w-0">
            <WlChatPanel
              ref="chatPanelRef" v-model:selected-session-id="selectedSessionId"
              v-model:selected-session-type="selectedSessionType" :core="weilaCore" :current-user-id="currentUserId"
              :before-send="beforeSend" :batch-resolve-session-profiles="batchResolveSessionProfiles"
              class="chat-panel h-full min-w-0" :class="[hasSelectedSession && 'chat-panel-selected', isSelectedSessionUnavailable && 'chat-panel-invalid']" message-list-height="calc(100vh - 220px)" show-forward show-withdraw
              :can-forward="canForward" :can-withdraw="canWithdraw"
              @delete-session="handleDeleteSessionRequest" @trigger-map-picker="openLocationPicker"
              @location-click="handleShowLocation" @ptt-error="handlePttError" @send-blocked="handleSendBlocked"
              @invalid-sessions-change="handleInvalidSessionsChange" @forward="handleForward" @withdraw="handleWithdraw"
            >
              <template #session-footer>
                <ChatLauncher :core="weilaCore" />
              </template>
              <template #session-actions>
                <UiButton
                  v-if="selectedSessionType !== undefined && (isGroupSessionType(selectedSessionType) || isIndividualSessionType(selectedSessionType))"
                  variant="text"
                  :aria-label="$t('chat.member-location')"
                  :title="$t('chat.member-location')"
                  @click="showLocationPanel = !showLocationPanel"
                >
                  <template #icon>
                    <i class="i-carbon-location" />
                  </template>
                  <span class="max-md:hidden">{{ $t('chat.member-location') }}</span>
                </UiButton>
                <UiButton
                  v-if="selectedGroupId !== undefined && !isSelectedSessionUnavailable"
                  variant="text"
                  :aria-label="t('group.settings.title')"
                  :title="t('group.settings.title')"
                  @click="showGroupSettingsPanel = !showGroupSettingsPanel"
                >
                  <template #icon>
                    <i class="i-carbon-overflow-menu-vertical" />
                  </template>
                  <span class="max-md:hidden">{{ t('group.settings.title') }}</span>
                </UiButton>
              </template>
            </WlChatPanel>
          </ResizablePanel>
          <template v-if="showLocationPanel">
            <ResizableHandle class="chat-resize-handle" aria-label="Resize location panel" />
            <ResizablePanel
              id="location"
              min-size="320px"
              max-size="600px"
              class="side-panel h-full border-l border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)] of-visible"
            >
              <div h-full flex flex-col>
                <div class="flex justify-between items-center p-3 border-b">
                  <span font-medium>{{ $t('chat.member-location') }}</span>
                  <UiButton intent="danger" variant="text" @click="showLocationPanel = false">
                    <template #icon>
                      <i class="i-carbon-close" />
                    </template>
                  </UiButton>
                </div>
                <RealtimeLocationPanel :id="realtimeLocationPanelId" :type="realtimeLocationPanelType" class="flex-1 min-h-0" />
              </div>
            </ResizablePanel>
          </template>
          <template v-if="showGroupSettingsPanel && selectedGroupId !== undefined">
            <ResizableHandle class="chat-resize-handle" aria-label="Resize group settings panel" />
            <ResizablePanel
              id="group-settings"
              min-size="320px"
              max-size="600px"
              class="side-panel h-full border-l border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)]"
            >
              <GroupSettings
                :group-id="selectedGroupId"
                @close="showGroupSettingsPanel = false"
                @success="handleGroupSettingsSuccess"
              />
            </ResizablePanel>
          </template>
        </Resizable>
      </div>
      <UiModal
        v-model="isLocationPickerOpen" title="发送位置" :footer="false" width="92vw"
        :mask-closable="!isSendingLocation" :esc-to-close="!isSendingLocation" :closable="!isSendingLocation"
        body-style="position: relative; height: 78vh; max-height: 680px; padding: 0; overflow: hidden;"
      >
        <MapPicker v-if="isLocationPickerOpen" ref="mapPickerRef" @update:value="handleLocationPicked" />
        <div v-if="isSendingLocation" absolute inset-0 z-10 flex items-center justify-center bg-white:70 backdrop-blur-sm>
          <UiSpin tip="正在上传位置图片..." />
        </div>
      </UiModal>
      <UiModal
        v-model="isLocationModalOpen" title="查看位置" :footer="false" width="92vw"
        body-style="position: relative; height: 78vh; max-height: 680px; padding: 0; overflow: hidden;"
      >
        <LocationViewer
          v-if="isLocationModalOpen && displayedLocation" :latitude="displayedLocation.latitude"
          :longitude="displayedLocation.longitude" :name="displayedLocation.name" :address="displayedLocation.address"
        />
      </UiModal>
      <UiModal
        v-model="isDeleteSessionModalOpen" :title="t('chat.delete-session.title')" :footer="false"
        :mask-closable="!isDeletingSession" :esc-to-close="!isDeletingSession" :closable="!isDeletingSession"
      >
        <div>{{ t('chat.delete-session.content', { name: pendingDeleteSessionName }) }}</div>
        <div mt6 flex justify-end gap3>
          <UiButton :disabled="isDeletingSession" @click="handleCancelDeleteSession">
            {{ t('button.cancel') }}
          </UiButton>
          <UiButton intent="danger" variant="primary" :loading="isDeletingSession" @click="handleConfirmDeleteSession">
            {{ t('button.confirm') }}
          </UiButton>
        </div>
      </UiModal>
      <ChatSessionPickerModal
        v-model:visible="isForwardPickerOpen"
        :core="weilaCore"
        title="转发到"
        :loading="isForwarding"
        :disabled-user-ids="[selfUserId]"
        @select="handleForwardTargetSelect"
      />
    </div>
  </UiPageHeader>
</template>

<style scoped>
.chat-layout {
  width: 100%;
  height: 100%;
}

.chat-pane,
.side-panel {
  height: 100%;
  overflow: hidden;
}

.chat-resize-handle {
  position: relative;
  flex: none;
  width: 6px;
  cursor: col-resize;
}

.chat-resize-handle::after {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 2px;
  width: 1px;
  background: transparent;
  content: '';
  transition: background-color 0.15s ease;
}

.chat-resize-handle:hover::after,
.chat-resize-handle[data-dragging]::after {
  background: var(--ui-color-primary);
}

@media (max-width: 767.98px) {
  .chat-resize-handle {
    display: none;
  }

  .chat-pane {
    --resizable-panel-size: 100% !important;
    flex: 1 1 100% !important;
  }

  .side-panel {
    position: fixed;
    inset: 0;
    z-index: 60;
    width: 100% !important;
    max-width: 100% !important;
    height: 100vh;
    height: 100dvh;
    border-left: 0;
  }

  .chat-panel > :deep(div:first-child) {
    width: 100%;
    border-right: 0;
  }

  .chat-panel > :deep(div:nth-child(2)) {
    display: none;
  }

  .chat-panel-selected > :deep(div:first-child) {
    display: none;
  }

  .chat-panel-selected > :deep(div:nth-child(2)) {
    display: block;
    padding: 12px;
  }

  .chat-panel-invalid > :deep(div:nth-child(2)) {
    padding-top: 56px;
  }

  .chat-mobile-invalid-bar {
    position: absolute;
    top: 0;
    right: 0;
    left: 0;
    z-index: 70;
    display: flex;
    gap: 4px;
    align-items: center;
    height: 48px;
    padding: 0 8px;
    font-size: 14px;
    color: var(--ui-color-text-2);
    background: var(--ui-color-bg-1);
    border-bottom: 1px solid var(--ui-color-border-2);
  }
}
</style>
