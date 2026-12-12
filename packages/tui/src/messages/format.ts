import { calculateAudioDuration } from '@vois/weila-sdk-node'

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
