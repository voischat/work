import { describe, expect, it } from 'vitest'
import { assert, integer, property, uint8Array } from 'fast-check'
import WeilaMsgHeader from './pb-msg-header'

const HEADER_LEN = WeilaMsgHeader.msgHeaderLen

describe('message header invariants', () => {
  it('round-trips every field the wire format stores', () => {
    assert(
      property(
        integer({ min: -(2 ** 31), max: 2 ** 31 - 1 }),
        integer({ min: -(2 ** 15), max: 2 ** 15 - 1 }),
        integer({ min: -(2 ** 15), max: 2 ** 15 - 1 }),
        integer({ min: -(2 ** 15), max: 2 ** 15 - 1 }),
        integer({ min: -(2 ** 15), max: 2 ** 15 - 1 }),
        integer({ min: -(2 ** 15), max: 2 ** 15 - 1 }),
        (length, version, flag, serviceID, commandID, seqNum) => {
          const header = new WeilaMsgHeader()
          header.value = { length, version, flag, serviceID, commandID, seqNum, reserved: 0 }

          const parsed = WeilaMsgHeader.parseFromBuffer(header.serializeToBuffer())

          expect(parsed?.value).toEqual(header.value)
        },
      ),
      { numRuns: 200 },
    )
  })

  it('builds a header whose length counts the header itself', () => {
    assert(
      property(integer({ min: 0, max: 2 ** 31 - 1 - HEADER_LEN }), (dataLength) => {
        const header = WeilaMsgHeader.buildWeilaMsgHeader(3, 7, dataLength)

        expect(header.value.length).toBe(dataLength + HEADER_LEN)
        expect(header.value.serviceID).toBe(15)
        expect(header.value.commandID).toBe((3 << 8) | 7)
      }),
    )
  })

  it('parses a header that starts at a byte offset inside a larger buffer', () => {
    const header = new WeilaMsgHeader()
    header.value = {
      length: 42,
      version: 1,
      flag: 2,
      serviceID: 15,
      commandID: 16,
      seqNum: 7,
      reserved: 0,
    }

    const padded = new Uint8Array(HEADER_LEN + 8)
    padded.set(header.serializeToBuffer(), 4)

    expect(WeilaMsgHeader.parseFromBuffer(padded.subarray(4, 4 + HEADER_LEN))?.value).toEqual(
      header.value,
    )
  })

  it('rejects buffers shorter than one header', () => {
    assert(
      property(uint8Array({ maxLength: HEADER_LEN - 1 }), (buffer) => {
        expect(WeilaMsgHeader.parseFromBuffer(buffer)).toBeUndefined()
      }),
    )
  })

  it('starts from an all-zero header', () => {
    expect(new WeilaMsgHeader().getValue()).toEqual({
      length: 0,
      version: 0,
      flag: 0,
      serviceID: 0,
      commandID: 0,
      seqNum: 0,
      reserved: 0,
    })
  })

  it('wraps the sequence at the signed 16-bit boundary', () => {
    try {
      WeilaMsgHeader.globalSeqNum = WeilaMsgHeader.maxSeqNum

      const first = WeilaMsgHeader.buildWeilaMsgHeader(3, 7, 0)
      const second = WeilaMsgHeader.buildWeilaMsgHeader(3, 7, 0)

      expect(first.value.seqNum).toBe(WeilaMsgHeader.maxSeqNum)
      expect(second.value.seqNum).toBe(0)
    } finally {
      WeilaMsgHeader.globalSeqNum = 0
    }
  })

  it('always writes a zero reserved field', () => {
    const header = new WeilaMsgHeader()
    header.value.reserved = 7

    expect(new DataView(header.serializeToBuffer().buffer).getInt16(14)).toBe(0)
  })

  it('keeps every allocated sequence inside the signed 16-bit wire field', () => {
    assert(
      property(integer({ min: 0, max: 999_999_999 }), (start) => {
        try {
          WeilaMsgHeader.globalSeqNum = start

          const header = WeilaMsgHeader.buildWeilaMsgHeader(3, 7, 0)
          const parsed = WeilaMsgHeader.parseFromBuffer(header.serializeToBuffer())

          expect(parsed?.value.seqNum).toBe(header.value.seqNum)
          expect(header.value.seqNum).toBeGreaterThanOrEqual(0)
          expect(header.value.seqNum).toBeLessThanOrEqual(WeilaMsgHeader.maxSeqNum)
        } finally {
          WeilaMsgHeader.globalSeqNum = 0
        }
      }),
      { numRuns: 200 },
    )
  })
})
