import { describe, expect, it } from 'vitest'
import { array, assert, property, uint8Array } from 'fast-check'
import CompoUint8Array from './compositor-array'

const byteArrays = array(uint8Array({ maxLength: 16 }), { maxLength: 20 })

describe('compositor invariants', () => {
  it('splits back exactly the arrays that were appended', () => {
    assert(
      property(byteArrays, (arrays) => {
        const composer = new CompoUint8Array()
        composer.putArrays(arrays)

        if (arrays.length === 0) {
          expect(composer.parseArrayList()).toBeNull()

          return
        }

        const split = composer.parseArrayList()

        expect(split).not.toBeNull()
        expect(split!.map((frame) => Array.from(frame))).toEqual(
          arrays.map((frame) => Array.from(frame)),
        )
      }),
    )
  })

  it('produces the same buffer whether arrays are appended one by one or as a batch', () => {
    assert(
      property(byteArrays, (arrays) => {
        const batch = new CompoUint8Array()
        batch.putArrays(arrays)

        const sequential = new CompoUint8Array()

        for (const frame of arrays) sequential.putArray(frame)

        expect(batch.getCompoArray()).toEqual(sequential.getCompoArray())
        expect(batch.getCompoLengthList()).toEqual(sequential.getCompoLengthList())
      }),
    )
  })

  it('keeps the total length equal to the sum of the appended arrays', () => {
    assert(
      property(byteArrays, (arrays) => {
        const composer = new CompoUint8Array()
        composer.putArrays(arrays)

        expect(composer.getCompoArray()?.length ?? 0).toBe(
          arrays.reduce((total, frame) => total + frame.length, 0),
        )
        expect(composer.getCompoLengthList()).toEqual(arrays.map((frame) => frame.length))
      }),
    )
  })

  it('reports an empty composer as null instead of undefined', () => {
    const composer = new CompoUint8Array()

    expect(composer.getCompoArray()).toBeNull()

    composer.putArrays([])
    expect(composer.getCompoArray()).toBeNull()
  })
})
