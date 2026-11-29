import { describe, expect, it } from 'vitest'
import { assert, property, uint8Array } from 'fast-check'
import { hexStr2Uint8Array, uint8Array2HexStr } from './pb-utils'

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
