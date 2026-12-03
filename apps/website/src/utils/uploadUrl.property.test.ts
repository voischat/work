import { describe, expect, it } from 'vitest'
import { toChatSafeUploadUrl } from './uploadUrl'

const BASE = 'https://app.example.com/v2/'

const relativePaths = [
  'a.png',
  './b.png',
  'tmp/c.png',
  'dir/sub/d.jpg',
  'a b.png',
]
const absoluteUrls = [
  'https://cdn.example.com/a.png',
  'http://cdn.example.com/a.png',
  'http://cdn.example.com/dir/a.png?v=1',
  'https://cdn.example.com/a.png?x=1&y=2#frag',
]

describe('the output is always an https URL with no query or fragment', () => {
  it('upgrades and strips query and fragment for absolute and relative inputs', () => {
    const inputs = [
      ...relativePaths,
      ...absoluteUrls,
      ...absoluteUrls.map(url => ({ url })),
    ]

    for (const input of inputs) {
      const output = toChatSafeUploadUrl(input, BASE)

      expect(new URL(output).protocol, String(JSON.stringify(input))).toBe('https:')
      expect(output).not.toContain('?')
      expect(output).not.toContain('#')
      expect(() => toChatSafeUploadUrl(input, BASE)).not.toThrow()
    }
  })

  it('drops a query and fragment that a relative input carries', () => {
    for (const suffix of ['?v=1', '#frag', '?v=1#frag']) {
      const output = toChatSafeUploadUrl(`tmp/a.png${suffix}`, BASE)

      expect(output).toBe('https://app.example.com/v2/tmp/a.png')
    }
  })
})

describe('a relative input resolves under the base URL', () => {
  it('keeps the base origin and the resolved pathname', () => {
    for (const input of relativePaths) {
      const output = new URL(toChatSafeUploadUrl(input, BASE))
      const expected = new URL(input, BASE)

      expect(output.origin, input).toBe(expected.origin)
      expect(output.pathname, input).toBe(expected.pathname)
      expect(output.href, input).toBe(expected.href)
    }
  })

  it('accepts relative and absolute sources wrapped in a { url } payload', () => {
    for (const input of [
      ...relativePaths,
      ...absoluteUrls,
    ]) {
      expect(() => toChatSafeUploadUrl({ url: input }, BASE), input).not.toThrow()
      expect(toChatSafeUploadUrl({ url: input }, BASE), input).toBe(toChatSafeUploadUrl(input, BASE))
    }
  })
})

describe('toChatSafeUploadUrl is idempotent', () => {
  it('returns the same string when applied to its own output', () => {
    const inputs = [
      ...relativePaths,
      ...absoluteUrls,
    ]

    for (const input of inputs) {
      const once = toChatSafeUploadUrl(input, BASE)

      expect(toChatSafeUploadUrl(once, BASE), input).toBe(once)
      expect(toChatSafeUploadUrl({ url: once }, BASE), input).toBe(once)
      expect(toChatSafeUploadUrl(once, 'https://other.example.com/')).toBe(once)
    }
  })
})

describe('an empty or missing url is rejected', () => {
  it('throws for empty string, nullish and url-less payloads', () => {
    const invalid = [
      '',
      undefined,
      null,
      {},
      { url: null },
      { url: '' },
      { url: 42 },
      { url: true },
    ]

    for (const input of invalid)
      expect(() => toChatSafeUploadUrl(input, BASE), JSON.stringify(input)).toThrow()
  })
})
