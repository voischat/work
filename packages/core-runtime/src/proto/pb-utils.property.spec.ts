import { describe, expect, it } from 'vitest'
import { assert, property, string, uint8Array } from 'fast-check'
import {
  getStringFromBase64,
  hexStr2Uint8Array,
  uint8Array2HexStr,
  uint8Array2Utf8Str,
} from './pb-utils'

function toBase64(text: string): string {
  return window.btoa(String.fromCharCode(...new TextEncoder().encode(text)))
}

describe('proto byte helpers', () => {
  it('round-trips arbitrary bytes through hex', () => {
    assert(
      property(uint8Array({ maxLength: 128 }), (bytes) => {
        expect(hexStr2Uint8Array(uint8Array2HexStr(bytes))).toEqual(bytes)
      }),
    )
  })

  it('rejects odd-length hex strings', () => {
    assert(
      property(uint8Array({ minLength: 1, maxLength: 32 }), (bytes) => {
        const hex = uint8Array2HexStr(bytes)

        expect(hexStr2Uint8Array(hex.slice(0, -1))).toBeUndefined()
      }),
    )
  })

  it('formats every byte as two lowercase digits', () => {
    assert(
      property(uint8Array({ maxLength: 64 }), (bytes) => {
        expect(uint8Array2HexStr(bytes)).toBe(
          [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join(''),
        )
      }),
    )
  })
})

describe('base64 text decode', () => {
  it('decodes valid base64 back to the text', () => {
    for (const text of ['', 'hello', '微喇', 'a/b+c='])
      expect(getStringFromBase64(toBase64(text)), text).toBe(text)
  })

  it('returns an empty string for malformed base64 or broken utf-8', () => {
    for (const input of ['%%%', 'a', '!!!!', '////'])
      expect(getStringFromBase64(input), input).toBe('')
  })
})

describe('utf-8 decode', () => {
  it('decodes one, two and three byte sequences', () => {
    for (const text of ['abc', 'é', '微喇'])
      expect(uint8Array2Utf8Str(new TextEncoder().encode(text)), text).toBe(text)
  })

  it('decodes every encoded string back to the same text', () => {
    assert(
      property(string({ maxLength: 64 }), (text) => {
        const bytes = new TextEncoder().encode(text)

        expect(uint8Array2Utf8Str(bytes)).toBe(new TextDecoder().decode(bytes))
      }),
    )
  })
})
