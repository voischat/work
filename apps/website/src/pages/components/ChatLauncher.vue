<script setup lang="ts">
import type { WeilaCore } from '@vois/weila-sdk-core'
import { WL_IDbSessionType } from '@vois/weila-sdk-core'
import { storeToRefs } from 'pinia'
import { computed, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { toast } from '~/components/ui/toast'
import { useWeilaStore } from '~/stores/weila'
import ChatSessionPickerModal from './ChatSessionPickerModal.vue'

interface Props {
  core: WeilaCore | null
}

const props = defineProps<Props>()

const router = useRouter()
const weilaStore = useWeilaStore()
const { userInfo } = storeToRefs(weilaStore)

const currentUserId = computed(() => userInfo.value?.userId ?? 0)

const modalVisible = shallowRef(false)

function openModal() {
  modalVisible.value = true
}

async function handleSelect(payload: {
  sessionId: string
  sessionType: number
  sessionName?: string
  sessionAvatar?: string
  memberCount?: number
}) {
  if (!props.core)
    return

  if (
    payload.sessionType === WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE
    && Number(payload.sessionId) === currentUserId.value
  ) {
    toast.warning('不能和自己发起个人对话')
    return
  }

  try {
    await props.core.weila_startNewSession(
      payload.sessionId,
      payload.sessionType,
      {
        ...(payload.sessionName !== undefined && { sessionName: payload.sessionName }),
        ...(payload.sessionAvatar !== undefined && { sessionAvatar: payload.sessionAvatar }),
        ...(payload.memberCount !== undefined && { memberCount: payload.memberCount }),
      },
    )

    await router.replace({
      path: '/workbench/message',
      query: {
        sessionId: payload.sessionId,
        sessionType: String(payload.sessionType),
        sessionName: payload.sessionName,
        sessionAvatar: payload.sessionAvatar,
      },
    })

    modalVisible.value = false
  }
  catch (err) {
    console.error('[ChatLauncher] Failed to start session:', err)
    toast.error('发起会话失败')
  }
}
</script>

<template>
  <div class="w-full">
    <UiButton
      variant="primary"
      long
      size="large"
      class="justify-center flex items-center gap-2 text-base"
      @click="openModal"
    >
      <template #icon>
        <i class="i-carbon-chat" />
      </template>
      <span>{{ $t('chat.start-conversation') }}</span>
    </UiButton>
  </div>

  <ChatSessionPickerModal
    v-model:visible="modalVisible"
    :core="core"
    @select="handleSelect"
  />
</template>
