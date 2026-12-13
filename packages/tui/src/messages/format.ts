import { calculateAudioDuration, WL_IDbMsgDataType } from '@vois/weila-sdk-node'

function httpsUrl(url: string): string {
  return url.replace(/^http(?!s)/, 'https')
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`
}

function durationLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60

  return `${minutes}:${String(rest).padStart(2, '0')}`
}

export function audioDuration(frameCount: number): string {
  return durationLabel(calculateAudioDuration(frameCount))
}

export function imageSourceUrl(
  thumbnail: string | undefined,
  url: string | undefined,
): string | undefined {
  const raw = thumbnail ?? url

  return raw !== undefined && raw !== '' ? httpsUrl(raw) : undefined
}

const TYPE_PREVIEW_LABELS: Record<number, string> = {
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE]: '[语音]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE]: '[图片]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE]: '[视频]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE]: '[文件]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE]: '[位置]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE]: '[对讲]',
}

export function previewLabel(msgType: number | undefined): string {
  if (msgType === undefined) return '[消息 -]'

  return TYPE_PREVIEW_LABELS[msgType] ?? `[消息 ${msgType}]`
}
