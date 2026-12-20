import {
  WL_AudioMsgData,
  WL_IDbAudioData,
  WL_IDbFileData,
  WL_IDbGroup,
  WL_IDbLocationShared,
  WL_IDbMsgData,
  WL_IDbMsgDataStatus,
  WL_IDbMsgDataType,
  WL_IDbPttData,
  WL_IDbService,
  WL_IDbServiceSessionInfo,
  WL_IDbSession,
  WL_IDbSessionExtra,
  WL_IDbSessionStatus,
  WL_IDbSessionType,
  WL_MsgBase,
  WL_MsgContent,
  WL_SessionProfileUpdate,
  WL_TextMsgData,
  WL_IDbSettingID,
  applySessionExtraProfile,
  isAudioData,
  isFileData,
  isGroupSessionType,
  isIndividualSessionType,
  isLocationShared,
  isPttData,
  isServiceSessionType,
} from '../database/db-data'
import { isNumber, isString } from './type-guards'
import { dbEnum } from '../database/db-enum'
import {
  default_group_logo,
  WL_CoreInterface,
  WL_PttAudioItem,
  WL_PttPacket,
  WL_PttPackType,
  WL_PttPayload,
} from './internal-data'
import { WL } from '../proto/weilapb'
import Long from 'long'
import { WeilaPBSessionWrapper } from '../proto/pb-session-wrapper'
import { WeilaDB } from '../database/db'
import { WLBuildMsgRet } from '../proto/pb-wrapper-data'
import { createLogger } from '../log/logger'
import { createPttFsm } from './ptt-fsm'
import type { WLRingPlayer, WL_AudioPort } from './ptt-fsm'
import { isRecord, type JsonValue } from './type-guards'
import {
  decompositionAudioData,
  fetchAudioDataFromUrl,
  fetchWithTimeout,
  getAppKeyAndId,
  getMsgDataIdByCombo,
  getOpusDataFrameCount,
} from './utils'
import md5 from 'crypto-js/md5.js'
import {
  WL_ExtEventID,
  WL_PttPlayIndData,
  WL_PttRecordInd,
  WL_PttRecordState,
} from './external-data'

const log = createLogger('MOD:session')

interface SpeechSynthesisPayload {
  user_id: number
  text: string
  speed: number
  vol: number
  et: string
  app_id: string
  sign: string
}

interface WL_BurstInfo {
  sessionId: string
  sessionType: number
  packetPayloadList: WL_PttPayload[]
  curMarker: WL_PttPackType
  dbMsgData: WL_AudioMsgData | null
  dbMsgId: number
  created: number
}

interface WL_ActiveSessionInfo {
  sessionId: string
  sessionType: number
}

function isDeepEqual(a: JsonValue, b: JsonValue): boolean {
  if (a === b) return true

  if (!isRecord(a) || !isRecord(b)) return false

  const aKeys = Object.keys(a)
  const bKeys = Object.keys(b)

  if (aKeys.length !== bKeys.length) return false

  for (const key of aKeys) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) return false

    if (!isDeepEqual(a[key], b[key])) return false
  }

  return true
}

type MsgPayload =
  | string
  | number
  | WL_IDbAudioData
  | WL_IDbFileData
  | WL_IDbLocationShared
  | WL_IDbPttData

interface BuiltMsg {
  content: WL_MsgContent
  req: WLBuildMsgRet
}

type MsgBuilder = (
  sessionId: string,
  sessionType: number,
  senderId: number,
  msgType: WL_IDbMsgDataType,
  data: MsgPayload,
) => BuiltMsg | undefined

const MSG_BUILDERS: Partial<Record<WL_IDbMsgDataType, MsgBuilder>> = {
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE]: buildTextMsg,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE]: buildFileOrVideoMsg,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE]: buildFileOrVideoMsg,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE]: buildImageMsg,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE]: buildLocationMsg,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE]: buildAudioMsg,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE]: buildPttMsg,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE]: buildWithdrawMsg,
}

function buildTextMsg(
  sessionId: string,
  sessionType: number,
  senderId: number,
  _msgType: WL_IDbMsgDataType,
  data: MsgPayload,
): BuiltMsg | undefined {
  if (!isString(data)) return undefined

  return {
    content: { msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE, textData: data },
    req: WeilaPBSessionWrapper.buildTextSessionMsgReq(
      Long.fromValue(sessionId),
      sessionType,
      senderId,
      false,
      data,
    ),
  }
}

function buildFileOrVideoMsg(
  sessionId: string,
  sessionType: number,
  senderId: number,
  msgType: WL_IDbMsgDataType,
  data: MsgPayload,
): BuiltMsg | undefined {
  if (!isFileData(data)) return undefined

  if (msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE) {
    return {
      content: { msgType, fileInfo: data },
      req: WeilaPBSessionWrapper.buildMediaInfoSessionMsgReq(
        Long.fromValue(sessionId),
        sessionType,
        senderId,
        false,
        data,
        true,
      ),
    }
  }

  if (msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE) {
    return {
      content: { msgType, fileInfo: data },
      req: WeilaPBSessionWrapper.buildMediaInfoSessionMsgReq(
        Long.fromValue(sessionId),
        sessionType,
        senderId,
        false,
        data,
        false,
      ),
    }
  }

  return undefined
}

function buildImageMsg(
  sessionId: string,
  sessionType: number,
  senderId: number,
  _msgType: WL_IDbMsgDataType,
  data: MsgPayload,
): BuiltMsg | undefined {
  if (!isFileData(data)) return undefined

  return {
    content: { msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE, fileInfo: data },
    req: WeilaPBSessionWrapper.buildImageSessionMsgReq(
      Long.fromValue(sessionId),
      sessionType,
      senderId,
      false,
      data.fileUrl ?? '',
    ),
  }
}

function buildLocationMsg(
  sessionId: string,
  sessionType: number,
  senderId: number,
  _msgType: WL_IDbMsgDataType,
  data: MsgPayload,
): BuiltMsg | undefined {
  if (!isLocationShared(data)) return undefined

  return {
    content: { msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE, location: data },
    req: WeilaPBSessionWrapper.buildLocationInfoSessionMsgReq(
      Long.fromValue(sessionId),
      sessionType,
      senderId,
      false,
      data,
    ),
  }
}

function buildAudioMsg(
  sessionId: string,
  sessionType: number,
  senderId: number,
  _msgType: WL_IDbMsgDataType,
  data: MsgPayload,
): BuiltMsg | undefined {
  if (!isAudioData(data)) return undefined

  const payload = data.data && data.data.length > 0 ? data.data : (data.audioUrl ?? '')

  return {
    content: { msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE, audioData: data },
    req: WeilaPBSessionWrapper.buildAudioSessionMsgReq(
      Long.fromValue(sessionId),
      sessionType,
      senderId,
      false,
      payload,
    ),
  }
}

function buildPttMsg(
  sessionId: string,
  sessionType: number,
  senderId: number,
  _msgType: WL_IDbMsgDataType,
  data: MsgPayload,
): BuiltMsg | undefined {
  if (!isPttData(data)) return undefined

  return {
    content: { msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE, pttData: data },
    req: WeilaPBSessionWrapper.buildPttSessionMsgReq(
      Long.fromValue(sessionId),
      sessionType,
      senderId,
      false,
      data,
    ),
  }
}

function buildWithdrawMsg(
  sessionId: string,
  sessionType: number,
  senderId: number,
  _msgType: WL_IDbMsgDataType,
  data: MsgPayload,
): BuiltMsg | undefined {
  if (!isNumber(data)) return undefined

  return {
    content: { msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE, withdrawMsgId: data },
    req: WeilaPBSessionWrapper.buildWithDrawMsgReq(
      Long.fromValue(sessionId),
      sessionType,
      senderId,
      false,
      data,
    ),
  }
}

type SessionResponseRoute = (
  serviceHead: WL.Service.ServiceHead.$Properties,
  sessionMessage: WL.Session.ISessionMessage | null | undefined,
) => void

async function saveSessionInfo(dBSession: WL_IDbSession): Promise<boolean> {
  if (isIndividualSessionType(dBSession.sessionType)) {
    const userInfo = await WeilaDB.getInstance().getUser(parseInt(dBSession.sessionId))

    if (userInfo) {
      dBSession.sessionName = userInfo.nick
      dBSession.sessionAvatar = userInfo.avatar
    }
  } else if (isGroupSessionType(dBSession.sessionType)) {
    const groupInfo: WL_IDbGroup | undefined = await WeilaDB.getInstance().getGroup(
      dBSession.sessionId,
    )

    if (groupInfo) {
      dBSession.sessionName = groupInfo.name
      dBSession.sessionAvatar = groupInfo.avatar || default_group_logo
    }
  } else if (isServiceSessionType(dBSession.sessionType)) {
    const idNumber = Long.fromValue(dBSession.sessionId)

    const service: WL_IDbService | undefined = await WeilaDB.getInstance().getService(idNumber.high)

    if (service) {
      dBSession.sessionName = service.name
      dBSession.sessionAvatar = service.avatar
    }
  }

  if (!dBSession.sessionName) {
    applySessionExtraProfile(dBSession)
  }

  await WeilaDB.getInstance().putSession(dBSession)

  return true
}

async function isTTSPermit(msgData: WL_IDbMsgData): Promise<boolean> {
  const sessionSetting = await WeilaDB.getInstance().getSessionSetting(
    msgData.sessionId,
    msgData.sessionType,
  )

  if (sessionSetting) {
    return sessionSetting.tts
  }

  return false
}

async function prepareSinglePlayback(
  audioMsgData: WL_IDbMsgData,
): Promise<WL_AudioMsgData | undefined> {
  if (audioMsgData.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE) {
    const audioData = audioMsgData.audioData

    if (!audioData.data && audioData.audioUrl) {
      const audioUrl = audioData.audioUrl.replace(/^http(?!s)/, 'https')

      try {
        const fetched = await fetchAudioDataFromUrl(audioUrl)

        if (fetched) {
          audioMsgData.audioData = fetched
        } else {
          audioMsgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR
          audioMsgData.audioData = {
            audioUrl: audioUrl,
            frameCount: 0,
          }
        }
      } catch {
        audioMsgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR
        audioMsgData.audioData = {
          audioUrl: audioUrl,
          frameCount: 0,
        }
      } finally {
        await WeilaDB.getInstance().putMsgData(audioMsgData)
      }

      if (audioMsgData.status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR) {
        return undefined
      }
    }

    return audioMsgData
  }

  if (audioMsgData.msgType !== WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE) {
    return undefined
  }

  const pttData = audioMsgData.pttData

  const audioData: WL_AudioMsgData = {
    ...audioMsgData,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
    audioData: {
      frameCount: pttData.frameCount,
      data: pttData.data,
    },
  }

  await WeilaDB.getInstance().putMsgData(audioData)

  return audioData.status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR ? undefined : audioData
}

export interface SessionModuleDeps {
  getServiceSession(sessionId: string): Promise<WL_IDbServiceSessionInfo | undefined>
  getGroupFromServer(groupId: string): Promise<WL_IDbGroup | undefined>
}

export function createSessionModule(
  coreInterface: WL_CoreInterface,
  audio: WL_AudioPort,
  ring: WLRingPlayer,
  deps: SessionModuleDeps,
) {
  const responseRoutes = new Map<number, SessionResponseRoute>([
    [
      WL.Session.SessionCommandId.SESSION_COMMAND_MSGDATA,
      (serviceHead, sessionMessage) => {
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          sessionMessage ? sessionMessage.rspMsg : null,
        )
      },
    ],
    [
      WL.Session.SessionCommandId.SESSION_COMMAND_GET_SESSION,
      (serviceHead, sessionMessage) => {
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          sessionMessage ? sessionMessage.rspGetSession : null,
        )
      },
    ],
    [
      WL.Session.SessionCommandId.SESSION_COMMAND_GET_MSG,
      (serviceHead, sessionMessage) => {
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          sessionMessage ? sessionMessage.rspGetMsg : null,
        )
      },
    ],
    [
      WL.Session.SessionCommandId.SESSION_COMMAND_READ_MSG,
      (serviceHead, sessionMessage) => {
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          sessionMessage ? sessionMessage.rspMsgRead : null,
        )
      },
    ],
    [
      WL.Session.SessionCommandId.SESSION_COMMAND_REMOVE_SESSION,
      (serviceHead) => {
        coreInterface.rspPbMsg(serviceHead.seq ?? 0, serviceHead.resultCode ?? 0, true)
      },
    ],
  ])

  let sessionList: WL_IDbSession[] = []
  let curBurstInfo: WL_BurstInfo | null = null
  let activeSession: WL_ActiveSessionInfo | null = null

  coreInterface.registerPbMsgHandler(WL.Service.ServiceID.SERVICE_SESSION, onPbMsgHandler)

  const pttFsm = createPttFsm(
    {
      onPlayInd: onPttPlayInd,
      onRecordPttPacketInd: onPttPacketRecv,
    },
    audio,
    ring,
  )

  function findSessionIndex(sessionId: string, sessionType: number): number {
    return sessionList.findIndex((value) => {
      return (
        value.sessionId === sessionId &&
        value.sessionType === dbEnum<WL_IDbSessionType>(sessionType)
      )
    })
  }

  function isActiveSession(sessionId: string, sessionType: number): boolean {
    return activeSession?.sessionId === sessionId && activeSession?.sessionType === sessionType
  }

  async function persistSessionUpdate(session: WL_IDbSession): Promise<void> {
    await WeilaDB.getInstance().putSession(session)
    coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_SESSION_UPDATED_IND, session)
  }

  async function updateSessionProfile(
    sessionId: string,
    sessionType: number,
    profile: WL_SessionProfileUpdate,
  ): Promise<WL_IDbSession | undefined> {
    const session = await WeilaDB.getInstance().getSession(sessionId, sessionType)

    if (!session) {
      return undefined
    }

    let changed = false
    const sessionName = profile.sessionName?.trim()

    if (sessionName && session.sessionName !== sessionName) {
      session.sessionName = sessionName
      changed = true
    }

    if (profile.sessionAvatar && session.sessionAvatar !== profile.sessionAvatar) {
      session.sessionAvatar = profile.sessionAvatar
      changed = true
    }

    if (profile.extra !== undefined || profile.memberCount !== undefined) {
      const extra: WL_IDbSessionExtra = isRecord(session.extra) ? { ...session.extra } : {}

      if (profile.memberCount !== undefined) extra.memberCount = profile.memberCount

      Object.assign(extra, profile.extra)

      if (!isDeepEqual(session.extra ?? null, extra)) {
        session.extra = extra
        changed = true
      }
    }

    if (!changed) {
      return session
    }

    const index = findSessionIndex(sessionId, sessionType)

    if (index !== -1) {
      sessionList[index] = session
      await persistSessionUpdate(sessionList[index])
    } else {
      await persistSessionUpdate(session)
    }

    return session
  }

  function applySessionMsgData(
    session: WL_IDbSession,
    msgData: WL_IDbMsgData,
    markRead: boolean,
    countUnread = true,
  ): void {
    const isIncoming = msgData.senderId !== coreInterface.getLoginUserInfo().userId
    const previousLastMsgId = session.lastMsgId || 0
    session.lastMsgId = msgData.msgId
    session.lastMsgData = msgData
    session.latestUpdate = new Date().getTime() / 1000

    if (markRead && msgData.msgId > 0) {
      session.readMsgId = Math.max(session.readMsgId || 0, msgData.msgId)

      if (msgData.msgId >= previousLastMsgId) {
        session.unreadCount = 0
      }
    } else if (
      countUnread &&
      isIncoming &&
      msgData.msgId > (session.readMsgId || 0) &&
      msgData.msgId > previousLastMsgId
    ) {
      session.unreadCount = (session.unreadCount || 0) + 1
    }
  }

  async function syncSessionReadAck(
    sessionId: string,
    sessionType: number,
    readMsgId: number,
  ): Promise<boolean> {
    if (readMsgId <= 0) {
      return true
    }

    const buildResult = WeilaPBSessionWrapper.buildMsgReadReq(
      Long.fromValue(sessionId),
      sessionType,
      readMsgId,
    )

    if (buildResult.resultCode === 0) {
      const rsp = await coreInterface.sendPbMsg(buildResult)
      log.info('设已读的响应结果', rsp)

      return true
    }

    return Promise.reject(new Error('创建读取消息异常:' + buildResult.resultCode))
  }

  async function updateSessionReadLocally(index: number, msgId: number): Promise<boolean> {
    if (index === -1 || msgId <= 0) {
      return false
    }

    const session = sessionList[index]
    const nextReadMsgId = Math.max(session.readMsgId || 0, msgId)

    if (nextReadMsgId <= (session.readMsgId || 0)) {
      return false
    }

    session.readMsgId = nextReadMsgId
    session.unreadCount = await WeilaDB.getInstance().countUnreadMsgDatas(
      session.sessionId,
      session.sessionType,
      nextReadMsgId,
      coreInterface.getLoginUserInfo().userId,
    )
    await persistSessionUpdate(session)

    return true
  }

  async function updateSessionByNewMsgData(
    msgData: WL_IDbMsgData,
    countUnread = true,
  ): Promise<void> {
    const index = findSessionIndex(msgData.sessionId, msgData.sessionType)
    const shouldMarkRead = isActiveSession(msgData.sessionId, msgData.sessionType)

    if (index === -1) {
      let session: WL_IDbSession = {
        sessionId: msgData.sessionId,
        sessionType: dbEnum<WL_IDbSessionType>(msgData.sessionType),
        combo_id_type: msgData.sessionId + '_' + msgData.sessionType,
        sessionName: '',
        sessionAvatar: '',
        status: WL_IDbSessionStatus.SESSION_ACTIVATE,
        readMsgId: 0,
        lastMsgId: 0,
        latestUpdate: 0,
      }

      if (isServiceSessionType(msgData.sessionType)) {
        const serviceSession: WL_IDbServiceSessionInfo | undefined = await deps.getServiceSession(
          msgData.sessionId,
        )

        if (serviceSession) {
          session.sessionId = msgData.sessionId
          session.sessionType = dbEnum<WL_IDbSessionType>(msgData.sessionType)
          session.sessionName = serviceSession.service.name
          session.sessionAvatar = serviceSession.service.avatar
          await WeilaDB.getInstance().putServiceSession(
            msgData.sessionId,
            serviceSession.serviceSession,
          )
        }
      } else {
        if (isGroupSessionType(msgData.sessionType)) {
          try {
            await deps.getGroupFromServer(session.sessionId)
          } catch (err) {
            log.error('新消息创建会话时获取群信息失败:', {
              sessionId: session.sessionId,
              sessionType: session.sessionType,
              err,
            })
          }
        }

        session = await WeilaDB.getInstance().fillSessionInfo(session)
      }

      applySessionMsgData(session, msgData, shouldMarkRead, countUnread)

      if (!shouldMarkRead) {
        session.readMsgId = session.readMsgId || 0
        session.unreadCount = session.unreadCount || 0
      }

      session.combo_id_type = session.sessionId + '_' + session.sessionType
      await WeilaDB.getInstance().putSession(session)
      sessionList.push(session)
      coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_NEW_SESSION_OPEN_IND, session)
    } else {
      applySessionMsgData(sessionList[index], msgData, shouldMarkRead, countUnread)
      await persistSessionUpdate(sessionList[index])
    }

    if (shouldMarkRead && msgData.msgId > 0) {
      void syncSessionReadAck(msgData.sessionId, msgData.sessionType, msgData.msgId).catch(
        (reason) => {
          log.error('同步活跃会话已读失败:', reason)
        },
      )
    }
  }

  async function getAudioMsgDataFromTextMsgData(msgData: WL_TextMsgData): Promise<WL_AudioMsgData> {
    try {
      const weilaTokenItem = await WeilaDB.getInstance().getSettingItem(
        WL_IDbSettingID.SETTING_LOGIN_TOKEN,
      )

      const weilaToken = weilaTokenItem?.data ?? ''
      let speakerInfo = ''
      const senderUserInfo = await WeilaDB.getInstance().getUser(msgData.senderId)

      if (senderUserInfo) {
        speakerInfo = senderUserInfo.nick
      } else {
        speakerInfo = '未知用户'
      }

      if (isGroupSessionType(msgData.sessionType)) {
        const groupInfo = await WeilaDB.getInstance().getGroup(msgData.sessionId)

        if (groupInfo) {
          speakerInfo += '在' + groupInfo.name + '里'
        }
      } else if (isServiceSessionType(msgData.sessionType)) {
        const service = await WeilaDB.getInstance().getService(
          Long.fromValue(msgData.sessionId).high,
        )

        if (service) {
          speakerInfo += '在' + service.name + '里'
        }
      }

      speakerInfo += '说'

      const appKeyAndId = WeilaDB.getAppAuthInfo() ?? getAppKeyAndId()
      const appId = appKeyAndId.appId ?? ''
      const appKey = appKeyAndId.appKey ?? ''
      const et = '' + (Math.floor(Date.now() / 1000) + 20)

      const data: SpeechSynthesisPayload = {
        user_id: coreInterface.getLoginUserInfo().userId,
        text: speakerInfo + msgData.textData,
        speed: 8,
        vol: 6,
        et,
        app_id: appId,
        sign: md5(et + appKey).toString(),
      }

      log.info('文字转语音，文字：%s', data.text)

      const response = await fetchWithTimeout(
        '/v1/speech/synthesis/ptt-flx?access-token=' + weilaToken,
        {
          method: 'POST',
          body: JSON.stringify(data),
          headers: { 'Content-Type': 'application/json' },
        },
      )

      if (response.ok) {
        const speechRsp = await response.json()

        if (speechRsp.errcode === 0) {
          let matchResult = speechRsp.data.url.match(/(http|https):\/\/([^/]+)\/(.+)/i)

          if (matchResult && matchResult.length >= 4) {
            const pttUrl = speechRsp.data.url

            const audioData = await fetchWithTimeout(pttUrl)
              .then((value) => {
                if (value.ok) {
                  return value.arrayBuffer()
                }

                log.error('获取音频数据出错:', value.statusText)

                return null
              })
              .catch((reason) => {
                log.error('获取音频数据失败', reason)
              })

            if (audioData) {
              const audioBytes = new Uint8Array(audioData.slice(10))

              const audioPayload: WL_IDbAudioData = {
                data: audioBytes,
                frameCount: getOpusDataFrameCount(audioBytes),
              }

              const audioMsgData: WL_AudioMsgData = {
                combo_id: '',
                sessionId: msgData.sessionId,
                sessionType: msgData.sessionType,
                msgId: msgData.msgId,
                msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
                created: msgData.created,
                senderId: msgData.senderId,
                audioData: audioPayload,
                autoReply: 0,
                status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_NEW,
              }

              audioMsgData.combo_id = getMsgDataIdByCombo(audioMsgData, 0)

              return audioMsgData
            } else {
              return Promise.reject(new Error('获取音频数据失败'))
            }
          } else {
            return Promise.reject(new Error('ptt的地址不正确'))
          }
        } else {
          return Promise.reject(new Error('获取ptt地址失败:' + speechRsp.errmsg))
        }
      } else {
        return Promise.reject(new Error(response.statusText))
      }
    } catch (e) {
      return Promise.reject(e)
    }
  }

  function onPbMsgHandler(data: WL.Service.IServiceMessage): void {
    const serverMessage = data
    const serviceHead = serverMessage.serviceHead

    if (!serviceHead) return

    if (serviceHead.commandType === WL.Service.CommandType.COMMAND_RESPONSE) {
      const commandId = serviceHead.commandId

      if (commandId !== undefined && commandId !== null) {
        const route = responseRoutes.get(commandId)

        if (route) route(serviceHead, serverMessage.sessionMessage)
      }
    } else if (serviceHead.commandType === WL.Service.CommandType.COMMAND_NOTIFY) {
      const sessionMessage = serverMessage.sessionMessage

      if (!sessionMessage) return

      if (serviceHead.commandId === WL.Session.SessionCommandId.SESSION_COMMAND_MSGDATA) {
        void (async () => {
          const ntfMsg = sessionMessage.ntfMsg

          if (!ntfMsg) return
          const msgDataRaw = ntfMsg.msgData

          if (!msgDataRaw) return
          const loginUserInfo = coreInterface.getLoginUserInfo()

          const msgDatas = WeilaDB.getInstance().convertFromMsgDataRaws(
            [msgDataRaw],
            loginUserInfo.userId,
          )

          log.info('转换后的消息:', msgDatas, msgDatas.length)

          if (msgDatas.length) {
            const msgData = msgDatas[0]
            msgData.combo_id = getMsgDataIdByCombo(msgData, 0)
            const isPttMsg = msgData.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE

            if (msgData.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE) {
              const { msgData: audioMsgData, isNewAudioItem } = await pttFsm.putPttMsgData(msgData)

              await updateSessionByNewMsgData(audioMsgData, isNewAudioItem)
            } else if (msgData.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE) {
              msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ
              isTTSPermit(msgData)
                .then(async (value) => {
                  if (value) {
                    const audioData = await getAudioMsgDataFromTextMsgData(msgData)
                    pttFsm.putAudioMsgData(audioData, false)
                  }
                })
                .catch((reason) => {
                  log.error('转TTS出错', reason)
                })
            } else if (msgData.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE) {
              msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_NEW
              pttFsm.putAudioMsgData(msgData, true)
            } else {
              msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ
            }

            log.info('incoming msgdata:', msgData)

            if (!isPttMsg) {
              if (msgData.msgType !== WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE) {
                await updateSessionByNewMsgData(msgData)
                coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND, msgData)
                await WeilaDB.getInstance().putMsgData(msgData)
              } else {
                const withdrawMsgId = msgData.withdrawMsgId

                if (withdrawMsgId !== undefined) {
                  const withdrawMsgData = await WeilaDB.getInstance().getMsgDataByMsgId(
                    msgData.sessionId,
                    msgData.sessionType,
                    withdrawMsgId,
                  )

                  log.info('withdraw msg is:', withdrawMsgData)

                  if (withdrawMsgData) {
                    withdrawMsgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_WITHDRAW
                    coreInterface.sendExtEvent(
                      WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND,
                      withdrawMsgData,
                    )
                    await WeilaDB.getInstance().putMsgData(withdrawMsgData)
                  }
                }
              }
            }
          }
        })()
      } else if (
        serviceHead.commandId === WL.Session.SessionCommandId.SESSION_COMMAND_BURST_CONTROL
      ) {
        log.info('收到发言控制消息:', sessionMessage.ntfBurstControl)
      }
    }
  }

  async function getMsgDataFromServer(
    sessionId: string,
    sessionType: number,
    fromMsgId: number,
    count: number,
  ): Promise<boolean> {
    const buildResult = WeilaPBSessionWrapper.buildMsgGetMsgReq(
      Long.fromValue(sessionId),
      sessionType,
      fromMsgId,
      count,
    )

    let readMsgId = 0

    const sessionIdx = sessionList.findIndex((value) => {
      return (
        value.sessionId === sessionId &&
        value.sessionType === dbEnum<WL_IDbSessionType>(sessionType)
      )
    })

    if (sessionIdx !== -1) {
      readMsgId = sessionList[sessionIdx].readMsgId
    }

    if (buildResult.resultCode === 0) {
      const rspGetMsg: WL.Session.IRspGetMsg = await coreInterface.sendPbMsg(buildResult)
      const msgList = rspGetMsg.msgList ?? []
      log.info('从服务器获取:' + msgList.length + ' 条记录')

      let msgDatas = WeilaDB.getInstance().convertFromMsgDataRaws(
        msgList,
        coreInterface.getLoginUserInfo().userId,
      )

      for (let msgData of msgDatas) {
        msgData.combo_id = getMsgDataIdByCombo(msgData, 0)
      }

      const nonWithdrawMsgDatas: WL_IDbMsgData[] = []

      for (const msgData of msgDatas) {
        if (msgData.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE) {
          if (msgData.withdrawMsgId) {
            const target = await WeilaDB.getInstance().getMsgDataByMsgId(
              msgData.sessionId,
              msgData.sessionType,
              msgData.withdrawMsgId,
            )

            if (target) {
              target.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_WITHDRAW
              await WeilaDB.getInstance().putMsgData(target)
            }
          }

          continue
        }

        nonWithdrawMsgDatas.push(msgData)
      }

      msgDatas = nonWithdrawMsgDatas

      const comboIdList = msgDatas.map((value) => {
        return value.combo_id
      })

      const oldMsgDatas = await WeilaDB.getInstance().getMsgDataByComboIds(comboIdList)

      if (oldMsgDatas.length) {
        const oldMsgComboIds = oldMsgDatas.map((value) => {
          return value.combo_id
        })

        msgDatas = msgDatas.filter((value) => {
          return oldMsgComboIds.indexOf(value.combo_id) === -1
        })
      }

      msgDatas.forEach((value) => {
        if (value.senderId !== coreInterface.getLoginUserInfo().userId) {
          if (value.msgId > readMsgId) {
            value.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_NEW
          } else {
            value.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ
          }
        } else {
          value.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENT
        }
      })

      await WeilaDB.getInstance().putMsgDatas(msgDatas)
      log.info('从服务器中获取会话%d条消息成功', msgDatas.length)

      return true
    }

    return Promise.reject(new Error('创建读取消息异常:' + buildResult.resultCode))
  }

  const audioPrefetchInFlight = new Set<string>()

  function prefetchAudioData(msgDatas: WL_IDbMsgData[]): Promise<void> {
    return msgDatas.reduce(
      (chain, msgData) => chain.then(() => prefetchAudioMsgData(msgData)),
      Promise.resolve(),
    )
  }

  async function prefetchAudioMsgData(msgData: WL_IDbMsgData): Promise<void> {
    if (msgData.msgType !== WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE) {
      return
    }

    const audioUrl = msgData.audioData.audioUrl

    if (!audioUrl || msgData.audioData.data || audioPrefetchInFlight.has(msgData.combo_id)) {
      return
    }

    audioPrefetchInFlight.add(msgData.combo_id)

    try {
      const audioData = await fetchAudioDataFromUrl(audioUrl)

      if (audioData?.data) {
        msgData.audioData = audioData

        await WeilaDB.getInstance().putMsgData(msgData)

        coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_MSG_AUDIO_READY_IND, msgData)
      }
    } catch (e) {
      log.error('后台获取音频数据异常:', e)
    } finally {
      audioPrefetchInFlight.delete(msgData.combo_id)
    }
  }

  async function getMsgDatas(
    sessionId: string,
    sessionType: number,
    startMsgId: number,
    count: number,
  ): Promise<WL_IDbMsgData[] | undefined> {
    let dbMsgDataList = []

    if (startMsgId === 0) {
      dbMsgDataList = await WeilaDB.getInstance().getLastMsgDatas(sessionId, sessionType, count)
    } else {
      dbMsgDataList = await WeilaDB.getInstance().getMsgDatasWithRange(
        sessionId,
        sessionType,
        startMsgId,
        count,
      )
    }

    log.info('从数据库得到的%d条数据:', dbMsgDataList.length)

    if (dbMsgDataList.length < count) {
      await getMsgDataFromServer(sessionId, sessionType, startMsgId, count)
    }

    const result = startMsgId
      ? await WeilaDB.getInstance().getMsgDatasWithRange(sessionId, sessionType, startMsgId, count)
      : await WeilaDB.getInstance().getLastMsgDatas(sessionId, sessionType, count)

    void prefetchAudioData(result)

    return result
  }

  async function setSessionMsgRead(
    sessionId: string,
    sessionType: number,
    msgId: number,
  ): Promise<boolean> {
    const index = findSessionIndex(sessionId, sessionType)
    const currentReadMsgId = index !== -1 ? sessionList[index].readMsgId || 0 : 0
    const targetMsgId = Math.max(currentReadMsgId, msgId)

    if (targetMsgId <= currentReadMsgId) {
      return true
    }

    if (index !== -1) {
      await updateSessionReadLocally(index, targetMsgId)
    }

    await syncSessionReadAck(sessionId, sessionType, targetMsgId)

    return true
  }

  async function setActiveSession(sessionId: string, sessionType: number): Promise<boolean> {
    activeSession = {
      sessionId,
      sessionType,
    }

    const index = findSessionIndex(sessionId, sessionType)

    if (index === -1) {
      return true
    }

    const session = sessionList[index]
    const targetMsgId = session.lastMsgId || 0

    if (targetMsgId > (session.readMsgId || 0)) {
      await updateSessionReadLocally(index, targetMsgId)
      await syncSessionReadAck(sessionId, sessionType, targetMsgId)
    }

    return true
  }

  function clearActiveSession(): void {
    activeSession = null
  }

  async function syncSessionsByType(type: number, settingId: WL_IDbSettingID): Promise<boolean> {
    const dbInstance = WeilaDB.getInstance()
    let settingItem = await dbInstance.getSettingItem(settingId)
    let latestTime = 0

    if (settingItem && isNumber(settingItem.data)) {
      latestTime = settingItem.data
    }

    const buildResult = WeilaPBSessionWrapper.buildGetSessionReq(Long.fromValue(latestTime), type)

    if (buildResult.resultCode === 0) {
      const rspMsg: WL.Session.IRspGetSession = await coreInterface.sendPbMsg(buildResult, 30000)

      log.info('buildGetSessionReq type=%d:', type, rspMsg)

      const latestUpdated = Long.fromValue(rspMsg.latestUpdated ?? 0).toNumber()

      if (!settingItem) {
        settingItem = { id: settingId, data: latestUpdated }
      } else {
        settingItem.data = latestUpdated
      }

      await dbInstance.putSettingItem(settingItem)

      const sessionInfoList = rspMsg.sessionInfoList ?? []
      log.info('initSessions type=%d:', type, sessionInfoList)

      if (sessionInfoList.length) {
        const sessionInfos: WL_IDbSession[] =
          await dbInstance.convertFromSessionRaw(sessionInfoList)

        await dbInstance.putSessions(sessionInfos)
        log.info('after convert type=%d:', type, sessionInfos)
      }

      return true
    }

    return Promise.reject(new Error('创建消息失败:' + buildResult.resultCode))
  }

  async function initSessions(): Promise<boolean> {
    await syncSessionsByType(0, WL_IDbSettingID.SETTING_SESSION_LATEST_UPDATE)
    await syncSessionsByType(1, WL_IDbSettingID.SETTING_CORP_SESSION_LATEST_UPDATE)

    sessionList = await WeilaDB.getInstance().getSessions()
    log.info('会话列表:', sessionList)

    return true
  }

  async function sendAudioMsg(
    sessionId: string,
    sessionType: number,
    audioUrl: string,
    frameCount?: number,
  ): Promise<boolean> {
    const audioData: WL_IDbAudioData = {
      audioUrl,
      frameCount: frameCount ? frameCount : 0,
    }

    return sendMsgData(
      sessionId,
      sessionType,
      audioData,
      WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
    )
  }

  async function sendPttMsgByData(
    sessionId: string,
    sessionType: number,
    data: Uint8Array,
  ): Promise<boolean> {
    const pttCodeData = data.subarray(10)

    const pttData: WL_IDbPttData = {
      data: pttCodeData,
      frameCount: getOpusDataFrameCount(pttCodeData),
      seqInPackage: 0,
      seq: Math.floor(Date.now() / 1000),
      mark: WL_PttPackType.PTT_WHOLE_PACK,
      sourceType: WL.Session.AudioSourceType.PTT_SOURCE_APP,
    }

    return sendMsgData(sessionId, sessionType, pttData, WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE)
  }

  async function sendMsgData(
    sessionId: string,
    sessionType: number,
    data: MsgPayload,
    msgType: WL_IDbMsgDataType,
    msgData?: WL_IDbMsgData,
  ): Promise<boolean> {
    const builder = MSG_BUILDERS[msgType]

    if (!builder) {
      return Promise.reject(new Error('创建消息失败:不存在消息类型:' + msgType))
    }

    const seqSetting = await WeilaDB.getInstance().getSettingItem(
      WL_IDbSettingID.SETTING_MSG_SENDING_SEQ,
    )

    const index = sessionList.findIndex((value) => {
      return (
        value.sessionId === sessionId &&
        value.sessionType === dbEnum<WL_IDbSessionType>(sessionType)
      )
    })

    const lastMsgData = await WeilaDB.getInstance().getLastMsgData(sessionId, sessionType)
    const senderId = msgData?.senderId ?? coreInterface.getLoginUserInfo().userId
    const built = builder(sessionId, sessionType, senderId, msgType, data)

    if (!built) {
      return Promise.reject(new Error('创建消息失败:不存在消息类型:' + msgType))
    }

    let dbMsgData: WL_IDbMsgData

    if (msgData) {
      dbMsgData = msgData
    } else {
      const base: WL_MsgBase = {
        combo_id: '',
        sessionId,
        sessionType,
        senderId,
        status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_UNSENT,
        created: new Date().getTime() / 1000,
        msgId: lastMsgData ? lastMsgData.msgId + 1 : 0,
        autoReply: 0,
      }

      dbMsgData = { ...base, ...built.content }

      const sendSeq = isNumber(seqSetting?.data) ? seqSetting.data : 0
      dbMsgData.combo_id = getMsgDataIdByCombo(dbMsgData, sendSeq)

      if (seqSetting) {
        seqSetting.data = sendSeq + 1
        await WeilaDB.getInstance().putSettingItem(seqSetting)
      }
    }

    const buildResult = built.req

    if (buildResult.resultCode === 0) {
      try {
        const rspMsg: WL.Session.IRspMsg = await coreInterface.sendPbMsg(buildResult)
        await WeilaDB.getInstance().delMsgDataByComboId(dbMsgData.combo_id)

        if (msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE && isNumber(data)) {
          const withdrawMsgId = data

          const originalMsg = await WeilaDB.getInstance().getMsgDataByMsgId(
            sessionId,
            sessionType,
            withdrawMsgId,
          )

          if (originalMsg) {
            originalMsg.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_WITHDRAW
            await WeilaDB.getInstance().putMsgData(originalMsg)
            coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND, originalMsg)
          }
        }

        log.info('发送消息成功,返回结果id:', rspMsg.msgId)
        dbMsgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENT
        dbMsgData.msgId = rspMsg.msgId ?? 0
        dbMsgData.combo_id = getMsgDataIdByCombo(dbMsgData, 0)

        if (index !== -1) {
          applySessionMsgData(sessionList[index], dbMsgData, true)
          log.info('session:', sessionList)
          await persistSessionUpdate(sessionList[index])
        } else {
          await startSession(sessionId, sessionType, undefined, dbMsgData.msgId, dbMsgData)
        }

        return true
      } catch (e) {
        log.error('发送会话消息失败:', e)
        dbMsgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_UNSENT

        return Promise.reject(e)
      } finally {
        if (msgType !== WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE) {
          await WeilaDB.getInstance().putMsgData(dbMsgData)
          coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_MSG_SEND_IND, dbMsgData)
        }
      }
    }

    return Promise.reject(new Error('创建消息失败:不存在消息类型:' + msgType))
  }

  async function deleteSession(sessionId: string, sessionType: number): Promise<boolean> {
    const buildMsgRet = WeilaPBSessionWrapper.buildRemoveSessionReq(
      Long.fromValue(sessionId),
      sessionType,
    )

    if (buildMsgRet.resultCode === 0) {
      try {
        await coreInterface.sendPbMsg(buildMsgRet)
      } finally {
        const sessionInfo = await WeilaDB.getInstance().getSession(sessionId, sessionType)
        const index = findSessionIndex(sessionId, sessionType)

        if (index !== -1) {
          sessionList.splice(index, 1)
        }

        if (isActiveSession(sessionId, sessionType)) {
          clearActiveSession()
        }

        if (sessionInfo) {
          await WeilaDB.getInstance().delSessions([sessionInfo.combo_id_type])
        }
      }

      return true
    }

    return Promise.reject(new Error('创建消息失败:' + buildMsgRet.resultCode))
  }

  async function startSession(
    sessionId: string,
    sessionType: number,
    extra?: WL_IDbSessionExtra,
    lastMsgId?: number,
    lastMsgData?: WL_IDbMsgData,
  ): Promise<WL_IDbSession> {
    const dbSessionInfo = await WeilaDB.getInstance().getSession(sessionId, sessionType)

    if (dbSessionInfo) {
      if (extra) {
        dbSessionInfo.extra = extra

        if (applySessionExtraProfile(dbSessionInfo)) {
          const index = findSessionIndex(sessionId, sessionType)

          if (index !== -1) {
            sessionList[index] = dbSessionInfo
            await persistSessionUpdate(sessionList[index])
          } else {
            await WeilaDB.getInstance().putSession(dbSessionInfo)
          }
        }
      }

      return dbSessionInfo
    }

    const sessionInfo: WL_IDbSession = {
      sessionId,
      sessionType: dbEnum<WL_IDbSessionType>(sessionType),
      combo_id_type: sessionId + '_' + sessionType,
      readMsgId: lastMsgId ? lastMsgId : 0,
      unreadCount: 0,
      latestUpdate: new Date().getTime() / 1000,
      lastMsgId: lastMsgId ? lastMsgId : 0,
      sessionName: '',
      sessionAvatar: default_group_logo,
      status: WL_IDbSessionStatus.SESSION_ACTIVATE,
      extra,
    }

    if (lastMsgData) {
      sessionInfo.lastMsgData = lastMsgData
    }

    await saveSessionInfo(sessionInfo)
    sessionList.push(sessionInfo)

    coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_NEW_SESSION_OPEN_IND, sessionInfo)

    return sessionInfo
  }

  async function initAudioSystem(): Promise<boolean> {
    return pttFsm.initAudio()
  }

  async function playSingleAudioItem(msgData: WL_AudioMsgData): Promise<boolean> {
    return pttFsm.playSingle(msgData)
  }

  async function playHistoryAudioItems(msgDatas: WL_AudioMsgData[]): Promise<boolean> {
    return pttFsm.playHistory(msgDatas)
  }

  function isPttFsmIdle(): boolean {
    return pttFsm?.isIdle() ?? true
  }

  function stopPlayAudio(): Promise<void> {
    pttFsm.stopPlayAudio()

    return pttFsm.waitForIdle(5000)
  }

  function pausePlayAudio(): void {
    pttFsm.pausePlayAudio()
  }

  function resumePlayAudio(): void {
    pttFsm.resumePlayAudio()
  }

  function getSinglePlayProgressMs(): Promise<number> {
    return pttFsm.getPlayProgressMs()
  }

  async function onPttPlayInd(
    audioItem: WL_PttAudioItem | null,
    indData: WL_PttPlayIndData,
  ): Promise<void> {
    const pttPlayInd = {
      msgData: audioItem ? audioItem.msgData : null,
      indData,
    }

    coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_PTT_PLAY_IND, pttPlayInd)
  }

  async function sendPttPacket(pttPacket: WL_PttPacket, isNotify: boolean): Promise<void> {
    const burstInfo = curBurstInfo

    if (!burstInfo) return

    log.info('onPttPacketRecv', burstInfo)

    const pttData: WL_IDbPttData = {
      seq: pttPacket.seq,
      data: pttPacket.data,
      frameCount: pttPacket.frameCount,
      seqInPackage: pttPacket.seqInPackage,
      mark: pttPacket.mark,
      sourceType: WL.Session.AudioSourceType.PTT_SOURCE_APP,
    }

    if (
      pttPacket.mark === WL_PttPackType.PTT_FIRST_PACK ||
      pttPacket.mark === WL_PttPackType.PTT_WHOLE_PACK
    ) {
      const seqSetting = await WeilaDB.getInstance().getSettingItem(
        WL_IDbSettingID.SETTING_MSG_SENDING_SEQ,
      )

      const lastMsgData = await WeilaDB.getInstance().getLastMsgData(
        burstInfo.sessionId,
        burstInfo.sessionType,
      )

      const audioData: WL_IDbAudioData = {
        data: pttData.data.slice(0),
        frameCount: pttData.frameCount,
      }

      const dbMsgData: WL_AudioMsgData = {
        combo_id: '',
        audioData,
        msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
        senderId: coreInterface.getLoginUserInfo().userId,
        sessionId: burstInfo.sessionId,
        sessionType: burstInfo.sessionType,
        autoReply: 0,
        msgId: lastMsgData ? lastMsgData.msgId + 1 : 0,
        created: 0,
        status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_UNSENT,
      }

      const burstSeq = isNumber(seqSetting?.data) ? seqSetting.data : 0
      dbMsgData.combo_id = getMsgDataIdByCombo(dbMsgData, burstSeq)
      burstInfo.dbMsgData = dbMsgData
    } else {
      const dbMsgData = burstInfo.dbMsgData

      if (!dbMsgData) return

      const audioData = dbMsgData.audioData

      if (!audioData?.data) return

      const newData = new Uint8Array(audioData.data.length + pttPacket.data.length)
      newData.set(audioData.data)
      newData.set(pttPacket.data, audioData.data.length)
      audioData.frameCount += pttPacket.frameCount
      audioData.data = newData
    }

    const dbMsgData = burstInfo.dbMsgData

    if (!dbMsgData) return

    const buildMsgRet = WeilaPBSessionWrapper.buildPttSessionMsgReq(
      Long.fromValue(burstInfo.sessionId),
      burstInfo.sessionType,
      coreInterface.getLoginUserInfo().userId,
      false,
      pttData,
    )

    if (buildMsgRet.resultCode === 0) {
      try {
        const rsp: WL.Session.IRspMsg = await coreInterface.sendPbMsg(buildMsgRet)
        dbMsgData.msgId = rsp.msgId ?? 0
        dbMsgData.created = Long.fromValue(rsp.created ?? 0).toNumber()
        dbMsgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENT
        await WeilaDB.getInstance().putMsgData(dbMsgData)
      } catch {
        dbMsgData.msgId = -1
        dbMsgData.created = new Date().getTime() / 1000
        dbMsgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_UNSENT
        await WeilaDB.getInstance().putMsgData(dbMsgData)
      } finally {
        const pttRecordInd: WL_PttRecordInd = {
          msgData: dbMsgData,
          state: WL_PttRecordState.PTT_AUDIO_RECORDING_START,
        }

        if (dbMsgData.status === WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENT) {
          if (pttPacket.mark === WL_PttPackType.PTT_INTER_PACK) {
            pttRecordInd.state = WL_PttRecordState.PTT_AUDIO_RECORDING
          } else if (
            pttPacket.mark === WL_PttPackType.PTT_END_PACK ||
            pttPacket.mark === WL_PttPackType.PTT_WHOLE_PACK
          ) {
            await WeilaDB.getInstance().delMsgDataByComboId(dbMsgData.combo_id)
            dbMsgData.combo_id = getMsgDataIdByCombo(dbMsgData, 0)
            await WeilaDB.getInstance().putMsgData(dbMsgData)
            const sessionIndex = findSessionIndex(burstInfo.sessionId, burstInfo.sessionType)

            if (sessionIndex !== -1) {
              applySessionMsgData(sessionList[sessionIndex], dbMsgData, true)
              await persistSessionUpdate(sessionList[sessionIndex])
            } else {
              await startSession(
                burstInfo.sessionId,
                burstInfo.sessionType,
                undefined,
                dbMsgData.msgId,
                dbMsgData,
              )
            }

            pttRecordInd.state = WL_PttRecordState.PTT_AUDIO_RECORDING_END
            coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_MSG_SEND_IND, dbMsgData)
          } else {
            pttRecordInd.state = WL_PttRecordState.PTT_AUDIO_RECORDING_START
          }
        } else {
          if (isNotify) {
            await pttFsm.releaseTalkByError()
            pttRecordInd.state = WL_PttRecordState.PTT_AUDIO_RECORDING_END
            coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_MSG_SEND_IND, dbMsgData)
          }
        }

        if (isNotify) {
          coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_PTT_RECORD_IND, pttRecordInd)
        }
      }
    }
  }

  async function sendPttPacketsByAudioData(
    sessionId: string,
    sessionType: number,
    audioData: Uint8Array,
  ): Promise<boolean> {
    let pttPayloads = decompositionAudioData(audioData)
    pttFsm.nextSeq()
    curBurstInfo = {
      curMarker: WL_PttPackType.PTT_FIRST_PACK,
      packetPayloadList: [],
      sessionId,
      sessionType,
      dbMsgData: null,
      dbMsgId: 0,
      created: 0,
    }

    for (let i = 0; i < pttPayloads.length; i++) {
      let mark = WL_PttPackType.PTT_INTER_PACK

      if (i === 0) {
        mark = WL_PttPackType.PTT_FIRST_PACK
      } else if (i === pttPayloads.length - 1) {
        mark = WL_PttPackType.PTT_END_PACK
      }

      if (pttPayloads.length === 1) {
        mark = WL_PttPackType.PTT_WHOLE_PACK
      }

      const pttMsgData: WL_PttPacket = {
        mark,
        data: pttPayloads[i].data,
        sourceType: 5,
        frameCount: pttPayloads[i].frameCount,
        seq: pttFsm.peekSeq(),
        seqInPackage: i,
      }

      await sendPttPacket(pttMsgData, false)
    }

    return true
  }

  async function onPttPacketRecv(pttPacket: WL_PttPacket): Promise<void> {
    return sendPttPacket(pttPacket, true)
  }

  async function requestTalk(sessionId: string, sessionType: number): Promise<boolean> {
    await pttFsm.requestTalk()
    curBurstInfo = {
      curMarker: WL_PttPackType.PTT_FIRST_PACK,
      packetPayloadList: [],
      sessionId,
      sessionType,
      dbMsgData: null,
      dbMsgId: 0,
      created: 0,
    }

    return true
  }

  async function releaseTalk(): Promise<boolean> {
    return pttFsm.releaseTalk()
  }

  function clearActiveSessionState(): void {
    clearActiveSession()
  }

  function getSessionList(): WL_IDbSession[] {
    return sessionList
  }

  function playNext() {
    return pttFsm.playNext()
  }

  return {
    applySessionMsgData,
    clearActiveSession,
    clearActiveSessionState,
    deleteSession,
    findSessionIndex,
    getAudioMsgDataFromTextMsgData,
    getMsgDataFromServer,
    getMsgDatas,
    getSessionList,
    getSinglePlayProgressMs,
    initAudioSystem,
    initSessions,
    isActiveSession,
    isPttFsmIdle,
    isTTSPermit,
    onPbMsgHandler,
    onPttPacketRecv,
    onPttPlayInd,
    pausePlayAudio,
    persistSessionUpdate,
    playHistoryAudioItems,
    playNext,
    playSingleAudioItem,
    prefetchAudioData,
    prefetchAudioMsgData,
    prepareSinglePlayback,
    releaseTalk,
    requestTalk,
    resumePlayAudio,
    saveSessionInfo,
    sendAudioMsg,
    sendMsgData,
    sendPttMsgByData,
    sendPttPacket,
    sendPttPacketsByAudioData,
    setActiveSession,
    setSessionMsgRead,
    startSession,
    stopPlayAudio,
    syncSessionReadAck,
    syncSessionsByType,
    updateSessionByNewMsgData,
    updateSessionProfile,
    updateSessionReadLocally,
  }
}
