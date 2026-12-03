import { describe, expect, it } from 'vitest'
import type { ThumbnailMediaKind } from './thumbnail'
import { getMessageThumbnailUrl } from './thumbnail'

const PROCESS: Record<ThumbnailMediaKind, string> = {
  image: 'style/hw320',
  video: 'video/snapshot,t_0,f_jpg,m_fast,w_320,ar_auto',
}

const KINDS: ThumbnailMediaKind[] = ['image', 'video']

const URLS = [
  'https://cdn.example.com/photo.jpg',
  'https://cdn.example.com/clip.mp4',
  '/relative/path/photo.jpg',
  'https://cdn.example.com/photo.jpg?',
  'https://cdn.example.com/photo.jpg?foo=bar',
  'https://cdn.example.com/photo.jpg?foo=bar&baz=1',
  'https://cdn.example.com/photo.jpg?x-oss-process=style/hw320',
  'https://cdn.example.com/photo.jpg?foo=bar?baz=1',
  'http://localhost:8080/media/clip.mp4?token=abc',
]

function questionMarks(value: string) {
  return value.split('?').length - 1
}

describe('getMessageThumbnailUrl', () => {
  it.each(KINDS)('appends the %s process after the right separator for every URL', (kind) => {
    for (const url of URLS) {
      const separator = url.includes('?') ? '&' : '?'

      expect(getMessageThumbnailUrl(url, kind)).toBe(
        `${url}${separator}x-oss-process=${PROCESS[kind]}`,
      )
    }
  })

  it.each(KINDS)('never introduces an extra question mark for %s URLs', (kind) => {
    for (const url of URLS) {
      expect(questionMarks(getMessageThumbnailUrl(url, kind))).toBe(Math.max(questionMarks(url), 1))
    }
  })

  it.each(KINDS)('stays empty for empty and undefined %s sources', (kind) => {
    expect(getMessageThumbnailUrl('', kind)).toBe('')
    expect(getMessageThumbnailUrl(undefined, kind)).toBe('')
  })
})
