import { describe, expect, it } from 'vitest'
import { WL_IDbMsgDataType } from '../database/db-data'
import { parseSessionServiceMsg } from './pb-service-msg-parser'

const CAPTURED_IMAGE_SERVICE_DATA =
  '{"service_type":"image","content":{"url":"http://weilacache.oss-cn-shenzhen.aliyuncs.com/media/cg/80001922/20261125/1875437_142130_1.jpg"}}'

function expectUnknownService(serviceData: string) {
  expect(parseSessionServiceMsg(serviceData)).toEqual({
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE,
    servicePayload: { type: 'unknown', raw: serviceData },
  })
}

describe('parseSessionServiceMsg', () => {
  const VALID_CASES: Array<[string, string]> = [
    ['image', CAPTURED_IMAGE_SERVICE_DATA],
    [
      'video',
      JSON.stringify({
        service_type: 'video',
        content: {
          url: 'https://cdn.example.com/clip.mp4',
          thumb: 'https://cdn.example.com/clip.jpg',
          name: 'clip.mp4',
          size: '2048',
        },
      }),
    ],
    [
      'file',
      JSON.stringify({
        service_type: 'file',
        content: {
          url: 'https://cdn.example.com/doc.pdf',
          thumb: 'https://cdn.example.com/pdf.png',
          name: 'doc.pdf',
          size: 4096,
        },
      }),
    ],
    [
      'location',
      JSON.stringify({
        service_type: 'location',
        content: {
          url: 'https://cdn.example.com/map.jpg',
          latitude: '30.123',
          longitude: '120.456',
          type: 'gcj02',
          name: 'Office',
          address: 'Hangzhou',
        },
      }),
    ],
    [
      'qrcode',
      JSON.stringify({
        service_type: 'qrcode',
        content: {
          url: 'https://cdn.example.com/qr.png',
          name: 'My Card',
          desc: 'Scan me',
          session_id: '80001922',
          session_type: '1',
        },
      }),
    ],
    [
      'session-member-change',
      JSON.stringify({
        service_type: 'session-member-change',
        content: {
          action: 'join',
          members: [
            { user_id: 1, nick: '张三' },
            { user_id: '2', nick: '李四' },
            { nick: 'No id' },
            { user_id: 3 },
          ],
        },
      }),
    ],
    ['group-destroy', '{"service_type":"group-destroy"}'],
    [
      'alarm-power',
      JSON.stringify({
        service_type: 'alarm-power',
        content: {
          user_id: 1,
          user_number: '70000001',
          user_nick: 'Ann',
          user_avatar: 'https://cdn.example.com/ann.jpg',
          timestamp: '1794454768',
          info: 'Battery 5%',
        },
      }),
    ],
    [
      'alarm-geofence',
      JSON.stringify({
        service_type: 'alarm-geofence',
        content: {
          user_id: 2,
          user_number: '70000002',
          user_nick: 'Bob',
          user_avatar: 'https://cdn.example.com/bob.jpg',
          geofence_id: 3,
          latitude: '30.1',
          longitude: '120.2',
          location_type: 0,
          transition_type: 2,
          timestamp: '1794454768',
          addr: 'Gate',
        },
      }),
    ],
    [
      'alarm-sos',
      JSON.stringify({
        service_type: 'alarm-sos',
        content: {
          user_id: 3,
          user_number: '70000003',
          user_nick: 'Cid',
          user_avatar: 'https://cdn.example.com/cid.jpg',
          latitude: 30.3,
          longitude: 120.4,
          location_type: 0,
          timestamp: 1794454768,
          addr: 'Park',
          info: 'Help',
        },
      }),
    ],
  ]

  it('parses every valid service payload', () => {
    const parsed = Object.fromEntries(
      VALID_CASES.map(([name, serviceData]) => [name, parseSessionServiceMsg(serviceData)]),
    )

    expect(parsed).toMatchSnapshot()
  })

  it('keeps malformed JSON as an unknown service payload', () => {
    expectUnknownService('{"service_type":')
  })

  it('keeps an unknown service type as an unknown service payload', () => {
    expectUnknownService(
      '{"service_type":"not-a-service","content":{"url":"https://example.com/a"}}',
    )
  })

  it('keeps an image without a url as an unknown service payload', () => {
    expectUnknownService('{"service_type":"image","content":{}}')
  })

  it('keeps a non-http url as an unknown service payload', () => {
    expectUnknownService('{"service_type":"image","content":{"url":"javascript:alert(1)"}}')
  })

  it('keeps a non-string url as an unknown service payload', () => {
    expectUnknownService('{"service_type":"image","content":{"url":42}}')
  })

  it('keeps a video without a url as an unknown service payload', () => {
    expectUnknownService('{"service_type":"video","content":{"name":"clip.mp4"}}')
  })

  it('keeps a file without a name as an unknown service payload', () => {
    expectUnknownService(
      '{"service_type":"file","content":{"url":"https://cdn.example.com/doc.pdf"}}',
    )
  })

  it('keeps out-of-range location coordinates as an unknown service payload', () => {
    expectUnknownService('{"service_type":"location","content":{"latitude":91,"longitude":120}}')
    expectUnknownService('{"service_type":"location","content":{"latitude":30,"longitude":181}}')
  })

  it('keeps a location without coordinates as an unknown service payload', () => {
    expectUnknownService('{"service_type":"location","content":{"name":"Office"}}')
  })

  it('keeps a qrcode without a url as an unknown service payload', () => {
    expectUnknownService('{"service_type":"qrcode","content":{"name":"My Card"}}')
  })

  it('keeps a member change without members as an unknown service payload', () => {
    expectUnknownService(
      '{"service_type":"session-member-change","content":{"action":"join","members":[]}}',
    )
    expectUnknownService('{"service_type":"session-member-change","content":{"action":"join"}}')
  })

  it('keeps a member change with an unknown action as an unknown service payload', () => {
    expectUnknownService(
      '{"service_type":"session-member-change","content":{"action":"invite","members":[{"user_id":1,"nick":"张三"}]}}',
    )
  })
})
