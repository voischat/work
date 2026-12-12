import {
  WL_IDbMsgDataType,
  WL_IDbMsgDataStatus,
  WL_IDbSessionType,
  type WL_IDbMsgData,
  type WL_IDbServicePayload,
} from '@vois/weila-sdk-node'
import { DEMO_PNG_DATA_URL } from '../src/messages/demo-image'

const SESSION_ID = '2001'
const SESSION_TYPE = WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE

function base<M extends WL_IDbMsgDataType>(
  msgId: number,
  msgType: M,
  senderId: number,
): {
  combo_id: string
  senderId: number
  sessionId: string
  sessionType: number
  msgId: number
  msgType: M
  created: number
  autoReply: number
  status: WL_IDbMsgDataStatus
} {
  return {
    combo_id: `${SESSION_ID}_${SESSION_TYPE}_${msgId}`,
    senderId,
    sessionId: SESSION_ID,
    sessionType: SESSION_TYPE,
    msgId,
    msgType,
    created: 1765000000 + msgId * 60,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
  }
}

const PEER = 41003

export function audioMessage(msgId: number, frameCount = 150): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE, PEER),
    audioData: { frameCount },
  }
}

export function imageMessage(msgId: number): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE, PEER),
    fileInfo: { fileSize: 86, fileName: '现场照片.png', fileThumbnail: DEMO_PNG_DATA_URL },
  }
}

export function imageWithoutSource(msgId: number): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE, PEER),
    fileInfo: { fileSize: 86, fileName: '现场照片.png' },
  }
}

export function videoMessage(msgId: number, thumbnail?: string): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE, PEER),
    fileInfo: {
      fileSize: 26_214_400,
      fileName: '部署录像.mp4',
      ...(thumbnail !== undefined ? { fileThumbnail: thumbnail } : {}),
    },
  }
}

export function fileMessage(msgId: number): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE, PEER),
    fileInfo: { fileSize: 1_048_576, fileName: '回归报告.pdf' },
  }
}

export function locationMessage(msgId: number): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE, PEER),
    location: {
      locationType: 'pos',
      latitude: 39.908722,
      longitude: 116.397499,
      title: '天安门广场',
      address: '北京市东城区东长安街',
    },
  }
}

export function pttMessage(msgId: number, frameCount = 75): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE, PEER),
    pttData: {
      seq: 1,
      seqInPackage: 0,
      sourceType: 0,
      frameCount,
      mark: 0,
      data: new Uint8Array(),
    },
  }
}

export function withdrawMessage(msgId: number, senderId: number): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE, senderId),
    withdrawMsgId: 0,
  }
}

export function serviceMessage(msgId: number, payload: WL_IDbServicePayload): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE, PEER),
    servicePayload: payload,
  }
}

export function switchMessage(msgId: number): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_SWITCH_TYPE, PEER),
    switchData: 'workbench',
  }
}

export function commandMessage(msgId: number): WL_IDbMsgData {
  return {
    ...base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_COMMAND_TYPE, PEER),
    command: '/status',
  }
}

export function unknownMessage(msgId: number): WL_IDbMsgData {
  return base(msgId, WL_IDbMsgDataType.WL_DB_MSG_DATA_UNKNOWN_TYPE, PEER)
}
