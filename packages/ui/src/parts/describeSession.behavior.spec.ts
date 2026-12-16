import type {
  WL_AudioMsgData,
  WL_FileMsgData,
  WL_IDbMsgData,
  WL_IDbSession,
  WL_LocationMsgData,
  WL_ServiceMsgData,
  WL_TextMsgData,
  WL_VideoMsgData,
} from '@vois/weila-sdk-core'

const INDIVIDUAL = WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE
const CORP_GROUP = WL_IDbSessionType.SESSION_CORP_GROUP_TYPE
import { WL_IDbMsgDataStatus, WL_IDbMsgDataType, WL_IDbSessionType } from '@vois/weila-sdk-core'
import { describe, expect, it } from 'vitest'
import { describeSession } from './describeSession'

const t = (key: string) => {
  const table: Record<string, string> = {
    'session.type.personal': '个人',
    'session.type.group': '群组',
    'session.type.service': '服务',
    'session.type.corpPersonal': '企业个人',
    'session.type.corpGroup': '企业群组',
    'session.type.corpTempGroup': '企业临时群组',
    'session.preview.image': '[图片]',
    'session.preview.voice': '[语音消息]',
    'session.preview.video': '[视频]',
    'session.preview.file': '[文件]',
    'session.preview.location': '[位置]',
    'session.preview.ptt': '[对讲]',
    'session.preview.qrcode': '[二维码名片]',
    'session.preview.memberChange': '[成员变更]',
    'session.preview.alarm': '[设备告警]',
    'session.preview.service': '[服务消息]',
    'message.groupDestroyed': '群聊已解散',
  }
  return table[key] ?? key
}

const baseMsg = {
  senderId: 7,
  sessionId: '42',
  sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
  created: 1794454768,
  autoReply: 0,
  status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
}

const textMsg: WL_TextMsgData = {
  combo_id: '42_1_1_0',
  msgId: 1,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
  textData: '你好',
}

const emptyTextMsg: WL_TextMsgData = {
  combo_id: '42_1_2_0',
  msgId: 2,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
  textData: '',
}

const imageMsg: WL_IDbMsgData = {
  combo_id: '42_1_3_0',
  msgId: 3,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE,
  fileInfo: { fileSize: 1 },
}

const audioMsg: WL_AudioMsgData = {
  combo_id: '42_1_4_0',
  msgId: 4,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
  audioData: { frameCount: 1 },
}

const videoMsg: WL_VideoMsgData = {
  combo_id: '42_1_5_0',
  msgId: 5,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE,
  fileInfo: { fileSize: 1 },
}

const fileMsg: WL_FileMsgData = {
  combo_id: '42_1_6_0',
  msgId: 6,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE,
  fileInfo: { fileSize: 1, fileName: '报表.xlsx' },
}

const unnamedFileMsg: WL_FileMsgData = {
  combo_id: '42_1_7_0',
  msgId: 7,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE,
  fileInfo: { fileSize: 1 },
}

const locationMsg: WL_LocationMsgData = {
  combo_id: '42_1_8_0',
  msgId: 8,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE,
  location: { locationType: 'gcj02', latitude: 31.2, longitude: 121.4 },
}

const pttMsg: WL_IDbMsgData = {
  combo_id: '42_1_9_0',
  msgId: 9,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE,
  pttData: {
    seq: 0,
    seqInPackage: 0,
    sourceType: 0,
    frameCount: 0,
    mark: 0,
    data: new Uint8Array(),
  },
}

const serviceMsg: WL_ServiceMsgData = {
  combo_id: '42_1_10_0',
  msgId: 10,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE,
  servicePayload: { type: 'qrcode' },
}

const memberChangeMsg: WL_ServiceMsgData = {
  combo_id: '42_1_11_0',
  msgId: 11,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE,
  servicePayload: {
    type: 'session-member-change',
    action: 'join',
    members: [{ userId: 3, nick: '成员' }],
  },
}

const groupDestroyMsg: WL_ServiceMsgData = {
  combo_id: '42_1_12_0',
  msgId: 12,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE,
  servicePayload: { type: 'group-destroy' },
}

const sosMsg: WL_ServiceMsgData = {
  combo_id: '42_1_13_0',
  msgId: 13,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE,
  servicePayload: { type: 'alarm-sos' },
}

const geofenceMsg: WL_ServiceMsgData = {
  combo_id: '42_1_14_0',
  msgId: 14,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE,
  servicePayload: { type: 'alarm-geofence' },
}

const unknownServiceMsg: WL_ServiceMsgData = {
  combo_id: '42_1_15_0',
  msgId: 15,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE,
  servicePayload: { type: 'unknown', raw: '' },
}

const unknownTypeMsg: WL_IDbMsgData = {
  combo_id: '42_1_16_0',
  msgId: 16,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_UNKNOWN_TYPE,
}

const withdrawnTextMsg: WL_TextMsgData = {
  combo_id: '42_1_17_0',
  msgId: 17,
  ...baseMsg,
  msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
  textData: '撤回前内容',
  status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_WITHDRAW,
}

function makeSession(
  sessionType: WL_IDbSession['sessionType'],
  lastMsgData?: WL_IDbMsgData,
): Pick<WL_IDbSession, 'sessionType' | 'lastMsgData'> {
  return {
    sessionType,
    lastMsgData,
  }
}

describe('describeSession type label', () => {
  it.each([
    [WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, '个人', true, false],
    [WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE, '企业个人', true, false],
    [WL_IDbSessionType.SESSION_GROUP_TYPE, '群组', false, true],
    [WL_IDbSessionType.SESSION_CORP_GROUP_TYPE, '企业群组', false, true],
    [WL_IDbSessionType.SESSION_CORP_GROUP_TMP_TYPE, '企业临时群组', false, true],
    [WL_IDbSessionType.SESSION_SERVICE_TYPE, '服务', false, false],
    [WL_IDbSessionType.SESSION_ROOM_TYPE, '', false, false],
  ])('labels session type %s as %s', (sessionType, expected, isIndividual, isGroup) => {
    const result = describeSession({ session: makeSession(sessionType), t })
    expect(result.typeName).toBe(expected)
    expect(result.isIndividual).toBe(isIndividual)
    expect(result.isGroup).toBe(isGroup)
  })

  it('falls back to the type label when the session carries no message', () => {
    const result = describeSession({
      session: makeSession(WL_IDbSessionType.SESSION_GROUP_TYPE),
      t,
    })
    expect(result.preview).toBe('群组')
  })
})

describe('describeSession preview', () => {
  it.each([
    ['plain text', textMsg, '你好'],
    ['empty text', emptyTextMsg, ''],
    ['image', imageMsg, '[图片]'],
    ['audio', audioMsg, '[语音消息]'],
    ['video', videoMsg, '[视频]'],
    ['location', locationMsg, '[位置]'],
    ['ptt', pttMsg, '[对讲]'],
  ])('previews %s', (_name, msg, expected) => {
    const result = describeSession({ session: makeSession(INDIVIDUAL, msg), t })
    expect(result.preview).toBe(expected)
  })

  it('appends the file name to the file preview', () => {
    const result = describeSession({ session: makeSession(INDIVIDUAL, fileMsg), t })
    expect(result.preview).toBe('[文件] 报表.xlsx')
  })

  it('trims the file preview when the file has no name', () => {
    const result = describeSession({ session: makeSession(INDIVIDUAL, unnamedFileMsg), t })
    expect(result.preview).toBe('[文件]')
  })

  it('falls back to the type label for a message type outside the preview switch', () => {
    const result = describeSession({ session: makeSession(CORP_GROUP, unknownTypeMsg), t })
    expect(result.preview).toBe('企业群组')
  })

  it('keeps the withdrawn message previewable by message type', () => {
    const result = describeSession({ session: makeSession(INDIVIDUAL, withdrawnTextMsg), t })
    expect(result.preview).toBe('撤回前内容')
  })

  it.each([
    ['qrcode', serviceMsg, '[二维码名片]'],
    ['member change', memberChangeMsg, '[成员变更]'],
    ['group destroy', groupDestroyMsg, '群聊已解散'],
    ['sos alarm', sosMsg, '[设备告警]'],
    ['geofence alarm', geofenceMsg, '[设备告警]'],
    ['unknown service payload', unknownServiceMsg, '[服务消息]'],
  ])('previews the %s service payload', (_name, msg, expected) => {
    const result = describeSession({
      session: makeSession(WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, msg),
      t,
    })
    expect(result.preview).toBe(expected)
  })

  it('keeps the withdrawn message previewable by message type', () => {
    const result = describeSession({
      session: makeSession(WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, withdrawnTextMsg),
      t,
    })
    expect(result.preview).toBe('撤回前内容')
  })

  it('does not mutate the session', () => {
    const session = makeSession(WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, textMsg)
    const snapshot = structuredClone(session)
    describeSession({ session, t })
    expect(structuredClone(session)).toEqual(snapshot)
  })
})
