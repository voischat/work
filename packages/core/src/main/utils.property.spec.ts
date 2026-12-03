import { describe, expect, it } from 'vitest'
import { WL_PttPackType } from 'main/internal-data'
import {
  calculateAudioDuration,
  calculateOpusDataFrame,
  getOpusDataFrameCount,
  getOpusDataListFromPttData,
  packPttPacket,
} from './utils'

const FLAGS = [0x00, 0x20, 0x80, 0xff]

function frame(flag: number, payloadLength: number, seed: number): Uint8Array {
  return Uint8Array.from({ length: payloadLength + 1 }, (_, index) =>
    index === 0 ? flag : (seed + index * 37) & 0xff,
  )
}

function generatedFrames(seed: number, count: number): Uint8Array[] {
  return Array.from({ length: count }, (_, index) =>
    frame(FLAGS[(seed + index) % FLAGS.length], 1 + ((seed + index * 7) % 10), seed + index * 11),
  )
}

describe('calculateAudioDuration invariant', () => {
  it('is the 20ms frame duration rounded to whole seconds for every count', () => {
    for (let frameCount = -100; frameCount <= 2000; frameCount++) {
      const expected = frameCount <= 0 ? 0 : Math.max(1, Math.round(frameCount * 0.02))

      expect(calculateAudioDuration(frameCount), String(frameCount)).toBe(expected)
    }
  })
})

describe('PTT packet round trip invariant', () => {
  it('parses back exactly the frames it packed for generated bursts', () => {
    for (let seed = 0; seed < 200; seed++) {
      const frames = generatedFrames(seed, seed % 6)

      const { packet } = packPttPacket(
        frames,
        { curMarker: WL_PttPackType.PTT_INTER_PACK, seqOfPackage: seed, seq: seed },
        seed % 2 === 0,
      )

      const parsed = getOpusDataListFromPttData(packet.data)

      expect(
        parsed.map((parsedFrame) => Array.from(parsedFrame)),
        `seed ${seed}`,
      ).toEqual(frames.map((original) => Array.from(original)))
      expect(packet.frameCount, `seed ${seed}`).toBe(frames.length)
      expect(calculateOpusDataFrame(packet.data), `seed ${seed}`).toBe(frames.length)
      expect(getOpusDataFrameCount(packet.data), `seed ${seed}`).toBe(frames.length)
    }
  })

  it('keeps an empty burst empty', () => {
    const { packet, nextState } = packPttPacket(
      [],
      { curMarker: WL_PttPackType.PTT_INTER_PACK, seqOfPackage: 0, seq: 0 },
      true,
    )

    expect(packet.data).toHaveLength(0)
    expect(packet.frameCount).toBe(0)
    expect(getOpusDataListFromPttData(packet.data)).toEqual([])
    expect(calculateOpusDataFrame(packet.data)).toBe(0)
    expect(nextState.curMarker).toBe(WL_PttPackType.PTT_END_PACK)
  })
})
