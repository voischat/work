<script setup lang="ts">
import type { WL_FileMsgData, WL_IDbUserInfo } from '@vois/weila-sdk-core'
import { WL_IDbMsgDataStatus } from '@vois/weila-sdk-core'
import { useWeilaUiI18n } from '../../i18n'

export interface WlFileBubbleProps {
  msg: WL_FileMsgData
  isSelf?: boolean
  sender?: WL_IDbUserInfo
}

const props = withDefaults(defineProps<WlFileBubbleProps>(), {
  isSelf: false,
})

const { t } = useWeilaUiI18n()

const emit = defineEmits<{
  (e: 'click', url: string): void
}>()

function isUploadFailed() {
  return (
    props.msg.status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_UNSENT ||
    props.msg.status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR
  )
}

function formatFileSize(bytes?: number): string {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}
</script>

<template>
  <div
    v-if="msg.fileInfo.fileName"
    class="rounded-xl overflow-hidden"
    :class="[
      isSelf ? 'bg-(--wl-accent)' : 'bg-(--wl-surface)',
      msg.fileInfo.fileUrl ? 'cursor-pointer' : 'opacity-60',
    ]"
    @click="msg.fileInfo.fileUrl && emit('click', msg.fileInfo.fileUrl)"
  >
    <div class="flex items-center gap-2.5 px-3 py-2.5">
      <img
        v-if="msg.fileInfo.fileThumbnail"
        :src="msg.fileInfo.fileThumbnail"
        class="size-10 object-contain shrink-0"
        alt=""
      />
      <div
        v-else
        class="size-10 shrink-0 rounded bg-(--wl-fill-2) flex items-center justify-center"
      >
        <span class="icon-[carbon--document] size-5 text-(--wl-text-muted)" />
      </div>
      <div class="min-w-0 flex-1">
        <div
          class="text-sm font-medium truncate"
          :class="isSelf ? 'text-(--wl-on-accent)' : 'text-(--wl-text)'"
        >
          {{ msg.fileInfo.fileName || t('message.file') }}
        </div>
        <div
          class="text-xs mt-0.5"
          :class="isSelf ? 'text-(--wl-accent-soft-2)' : 'text-(--wl-text-muted)'"
        >
          {{
            msg.fileInfo.fileUrl
              ? formatFileSize(msg.fileInfo.fileSize)
              : isUploadFailed()
                ? t('message.uploadFailed')
                : t('message.uploading')
          }}
        </div>
      </div>
    </div>
  </div>
</template>
