import {
  WL_IDbMsgDataType,
  WL_IDbMsgDataStatus,
  WL_IDbSessionType,
  WL_ExtEventID,
  type WL_ExtEventCallback,
  type WL_IDbMsgData,
  type WL_IDbSession,
  type WL_IDbUserInfo,
  type WL_SubscribeMap,
  type WlEventRecord,
} from '@vois/weila-sdk-node'
import type { TuiCorePort, TuiHost } from './app-host'
import { DEMO_PNG_DATA_URL } from './messages/demo-image'

const DEMO_USER: WL_IDbUserInfo = {
  userId: 70015888,
  weilaNum: '70015888',
  sex: 1,
  nick: '终端演示账号',
  pinyinName: '',
  avatar: '',
  status: 1,
  userType: 0,
  created: 1700000000,
}

interface DemoMessageSeed {
  sessionId: string
  sessionType: WL_IDbSession['sessionType']
  senderId: number
  text: string
}

const DEMO_SEEDS: DemoMessageSeed[] = [
  {
    sessionId: '70016001',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    senderId: 70016001,
    text: '早,今天的联调环境建好了',
  },
  {
    sessionId: '70016001',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    senderId: DEMO_USER.userId,
    text: '收到,我这边开始跑回归',
  },
  {
    sessionId: '70016001',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    senderId: 70016001,
    text: '跑完丢我一份报告',
  },
  {
    sessionId: '70016002',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    senderId: 70016002,
    text: '语音那边的帧率问题复现了吗',
  },
  {
    sessionId: '70016002',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    senderId: DEMO_USER.userId,
    text: '复现了,是 ring buffer 满了丢帧',
  },
  {
    sessionId: 'demo-group',
    sessionType: WL_IDbSessionType.SESSION_GROUP_TYPE,
    senderId: 70016001,
    text: '周五评审改到周四下午两点',
  },
  {
    sessionId: 'demo-group',
    sessionType: WL_IDbSessionType.SESSION_GROUP_TYPE,
    senderId: 70016002,
    text: '收到',
  },
]

const RICH_SESSION_ID = 'demo-rich'
const RICH_SESSION_TYPE = WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE

function richBase<M extends WL_IDbMsgDataType>(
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
    combo_id: `${RICH_SESSION_ID}_${RICH_SESSION_TYPE}_rich_${msgId}`,
    senderId,
    sessionId: RICH_SESSION_ID,
    sessionType: RICH_SESSION_TYPE,
    msgId,
    msgType,
    created: 1765001000 + (msgId - 100) * 30,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
  }
}

const RICH_MESSAGES: Array<() => WL_IDbMsgData> = [
  () => ({
    ...richBase(100, WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE, 70016003),
    audioData: { frameCount: 150 },
  }),
  () => ({
    ...richBase(101, WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE, DEMO_USER.userId),
    fileInfo: { fileSize: 86, fileName: '现场照片.png', fileThumbnail: DEMO_PNG_DATA_URL },
  }),
  () => ({
    ...richBase(102, WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE, 70016003),
    fileInfo: { fileSize: 26_214_400, fileName: '部署录像.mp4' },
  }),
  () => ({
    ...richBase(103, WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE, 70016003),
    fileInfo: { fileSize: 1_048_576, fileName: '回归报告.pdf' },
  }),
  () => ({
    ...richBase(104, WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE, 70016003),
    location: {
      locationType: 'pos',
      latitude: 39.908722,
      longitude: 116.397499,
      title: '天安门广场',
      address: '北京市东城区东长安街',
    },
  }),
  () => ({
    ...richBase(105, WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE, DEMO_USER.userId),
    pttData: {
      seq: 1,
      seqInPackage: 0,
      sourceType: 0,
      frameCount: 75,
      mark: 0,
      data: new Uint8Array(),
    },
  }),
  () => ({
    ...richBase(106, WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE, 70016003),
    withdrawMsgId: 0,
  }),
  () => ({
    ...richBase(107, WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE, 70016003),
    servicePayload: {
      type: 'session-member-change',
      action: 'join',
      members: [{ userId: 70016004, nick: '赵工' }],
    },
  }),
  () => ({
    ...richBase(108, WL_IDbMsgDataType.WL_DB_MSG_DATA_SWITCH_TYPE, 70016003),
    switchData: 'workbench',
  }),
  () => ({
    ...richBase(109, WL_IDbMsgDataType.WL_DB_MSG_DATA_COMMAND_TYPE, 70016003),
    command: '/status',
  }),
  () => richBase(110, WL_IDbMsgDataType.WL_DB_MSG_DATA_UNKNOWN_TYPE, 70016003),
]

function buildRichMessages(): WL_IDbMsgData[] {
  return RICH_MESSAGES.map((build) => build())
}

function buildSeedMessages(): WL_IDbMsgData[] {
  return DEMO_SEEDS.map((seed, index) => ({
    combo_id: `${seed.sessionId}_${seed.sessionType}_${index + 1}`,
    senderId: seed.senderId,
    sessionId: seed.sessionId,
    sessionType: seed.sessionType,
    msgId: index + 1,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
    created: 1765000000 + index * 60,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    textData: seed.text,
  }))
}

function buildDemoSessions(messages: WL_IDbMsgData[]): WL_IDbSession[] {
  const definitions = [
    {
      sessionId: '70016001',
      sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      sessionName: '王工',
      unreadCount: 1,
    },
    {
      sessionId: '70016002',
      sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      sessionName: '李工',
      unreadCount: 0,
    },
    {
      sessionId: 'demo-group',
      sessionType: WL_IDbSessionType.SESSION_GROUP_TYPE,
      sessionName: '联调群',
      unreadCount: 2,
    },
    {
      sessionId: 'demo-rich',
      sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
      sessionName: '消息演示',
      unreadCount: 11,
    },
  ]

  return definitions.map((definition, index) => {
    const lastMsgData = messages.findLast(
      (msg) => msg.sessionId === definition.sessionId && msg.sessionType === definition.sessionType,
    )

    return {
      combo_id_type: `${definition.sessionId}_${definition.sessionType}`,
      sessionId: definition.sessionId,
      sessionType: definition.sessionType,
      sessionName: definition.sessionName,
      sessionAvatar: '',
      readMsgId: lastMsgData?.msgId ?? 0,
      lastMsgId: lastMsgData?.msgId ?? 0,
      unreadCount: definition.unreadCount,
      latestUpdate: 1765000000 + index,
      status: 0,
      lastMsgData,
    }
  })
}

export function createDemoHost(): TuiHost {
  const events: WlEventRecord[] = []
  const messages = [...buildSeedMessages(), ...buildRichMessages()]
  const sessions = buildDemoSessions(messages)
  const sessionSubscribers: WL_SubscribeMap['sessionList']['callback'][] = []
  const messageSubscribers: Array<{
    filter: { sessionId: string; sessionType: number }
    callback: WL_SubscribeMap['messages']['callback']
  }> = []
  const eventListeners: WL_ExtEventCallback[] = []
  let nextMsgId = messages.length + 1
  let nextEventId = 0

  function emitExtEvent(eventData: WL_IDbMsgData): void {
    const eventId = ++nextEventId

    events.push({ eventId, text: 'demo:WL_EXT_MSG_SEND_IND' })

    for (const listener of eventListeners) listener(WL_ExtEventID.WL_EXT_MSG_SEND_IND, eventData)

    for (const subscriber of messageSubscribers) {
      if (
        subscriber.filter.sessionId === eventData.sessionId &&
        subscriber.filter.sessionType === eventData.sessionType
      ) {
        subscriber.callback(eventData)
      }
    }
  }

  const core: TuiCorePort = {
    getLoginUserInfo: () => DEMO_USER,

    weila_login: async () => {
      return DEMO_USER
    },

    weila_setAuthInfo: () => {},

    weila_setWebSock: () => {},

    weila_getSessionsFromDb: async () => sessions,

    weila_getUserInfos: async () => [],

    weila_setProfileResolver: () => {},

    weila_getMsgDatas: async (sessionId, sessionType, fromMsgId, count) => {
      return messages
        .filter((msg) => msg.sessionId === sessionId && msg.sessionType === sessionType)
        .filter((msg) => msg.msgId > fromMsgId)
        .slice(0, count)
    },

    weila_sendTextMsg: async (sessionId, sessionType, text) => {
      const msgData: WL_IDbMsgData = {
        combo_id: `${sessionId}_${sessionType}_${nextMsgId}`,
        senderId: DEMO_USER.userId,
        sessionId,
        sessionType,
        msgId: nextMsgId++,
        msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
        created: Math.floor(Date.now() / 1000),
        autoReply: 0,
        status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENT,
        textData: text,
      }

      messages.push(msgData)
      emitExtEvent(msgData)

      return true
    },

    weila_subscribe: (topic, callback, options) => {
      if (topic === 'sessionList') {
        const handler = callback as WL_SubscribeMap['sessionList']['callback']

        sessionSubscribers.push(handler)

        if (options?.immediately) handler(sessions)

        return () => {
          const index = sessionSubscribers.indexOf(handler)

          if (index !== -1) sessionSubscribers.splice(index, 1)
        }
      }

      const handler = callback as WL_SubscribeMap['messages']['callback']
      const filter = options?.filter ?? { sessionId: '', sessionType: -1 }

      messageSubscribers.push({ filter, callback: handler })

      return () => {
        const index = messageSubscribers.findIndex((subscriber) => subscriber.callback === handler)

        if (index !== -1) messageSubscribers.splice(index, 1)
      }
    },

    weila_onEvent: (callback) => {
      eventListeners.push(callback)
    },

    weila_logout: async () => {
      return true
    },
  }

  return { core, events }
}
