import AES from 'crypto-js/aes.js'
import encBase64 from 'crypto-js/enc-base64.js'
import encHex from 'crypto-js/enc-hex.js'
import encUtf8 from 'crypto-js/enc-utf8.js'
import modeEcb from 'crypto-js/mode-ecb.js'
import padZeroPadding from 'crypto-js/pad-zeropadding.js'
import { describe, expect, it } from 'vitest'
import {
  assert,
  constant,
  constantFrom,
  double,
  oneof,
  property,
  string,
  tuple,
  uniqueArray,
} from 'fast-check'
import { WL_IDbMsgDataType } from '../database/db-data'
import { TextMsgDataParser } from './pb-textmsg-parser'

const RUNS = 200
const MAP_URL = 'https://cdn.example.com/map.png'

function encryptExtendText(extendText: string): string {
  const textWordArray = encUtf8.parse(extendText)
  const bufferLen = textWordArray.sigBytes + 4
  const left = bufferLen % 16 > 0 ? 16 - (bufferLen % 16) : 0
  const lenDataBuffer = new ArrayBuffer(4 + left)
  const lenDataView = new DataView(lenDataBuffer)
  lenDataView.setInt32(lenDataBuffer.byteLength - 4, textWordArray.sigBytes)

  const lenDataHexStr = Array.from(new Uint8Array(lenDataBuffer), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('')

  const lenDataWordArray = encHex.parse(lenDataHexStr)

  return AES.encrypt(textWordArray.concat(lenDataWordArray), TextMsgDataParser.getCK(), {
    mode: modeEcb,
    padding: padZeroPadding,
  }).toString()
}

function servicePayload(params: [string, string][]): string {
  const query = params.map(([key, value]) => `${key}=${value}`).join('&')

  return `${TextMsgDataParser.EXTEND_START_FLAG}${MAP_URL}?${query}${TextMsgDataParser.EXTEND_END_FLAG}`
}

function decode(params: [string, string][]) {
  return TextMsgDataParser.decodeSessionTextMsg(encryptExtendText(servicePayload(params)))
}

const base64 = (value: string) => encBase64.stringify(encUtf8.parse(value))

const locationParam = oneof(
  tuple(constant('locationType'), constantFrom('wgs84', 'gcj02', '')),
  tuple(
    constant('latitude'),
    double({ min: -90, max: 90, noNaN: true }).map((value) => String(value)),
  ),
  tuple(
    constant('longitude'),
    double({ min: -180, max: 180, noNaN: true }).map((value) => String(value)),
  ),
  tuple(constant('name'), string({ maxLength: 20 }).map(base64)),
  tuple(constant('address'), string({ maxLength: 20 }).map(base64)),
)

describe('text message payload invariants', () => {
  it('round-trips arbitrary unicode text through encode and decode', () => {
    assert(
      property(string({ maxLength: 200 }), (text) => {
        const encoded = TextMsgDataParser.encodeSessionTextMsg({
          dataType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
          data: text,
        })

        if (encoded === undefined) return

        expect(TextMsgDataParser.decodeSessionTextMsg(encoded)).toEqual({
          msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
          textData: text,
        })
      }),
      { numRuns: RUNS },
    )
  })

  it('decodes a location payload independently of parameter order', () => {
    assert(
      property(uniqueArray(locationParam, { maxLength: 5, selector: ([key]) => key }), (params) => {
        const base: [string, string][] = [['serviceType', 'location'], ...params]
        const ordered = decode(base)

        expect(ordered?.msgType).toBe(WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE)

        for (const permutation of [
          base.toReversed(),
          base.toSorted(([a], [b]) => a.localeCompare(b)),
        ])
          expect(decode(permutation), JSON.stringify(permutation)).toEqual(ordered)
      }),
      { numRuns: RUNS },
    )
  })

  it('never throws on arbitrary service parameter values', () => {
    assert(
      property(string({ maxLength: 40 }), string({ maxLength: 40 }), (name, address) => {
        expect(() =>
          decode([
            ['serviceType', 'location'],
            ['name', name],
            ['address', address],
          ]),
        ).not.toThrow()
      }),
      { numRuns: RUNS },
    )
  })

  it('never throws on arbitrary ciphertext', () => {
    assert(
      property(string({ maxLength: 200 }), (data) => {
        expect(() => TextMsgDataParser.decodeSessionTextMsg(data)).not.toThrow()
      }),
      { numRuns: RUNS },
    )
  })
})
