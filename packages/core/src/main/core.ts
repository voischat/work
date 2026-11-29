/* oxlint-disable import/default -- worker-rspack-loader emits this module as a Worker factory with a default export */
import Network from 'main/network.worker'
/* oxlint-enable import/default */
import WeilaPbDispatcher from 'main/pb-dispatcher'
import WeilaNetworkGateway from 'main/network-gateway'
import { createMainFsmMachine } from 'main/main-fsm-host'
import { fsmEvents } from 'fsm/machines'
import type { MainActor } from 'fsm/machines'
import { createActor } from 'xstate'
import Long from 'long'

import {
  WL_CoreInterface,
  WL_LoginParam,
  WL_NetworkEvent,
  WL_NetworkEventPayload,
  WL_NetworkEventID,
  WL_PbMsgHandler,
  WL_PbMsgResponse,
  WL_PromiseCallback,
} from 'main/internal-data'
import { createMediaMsgContent } from 'main/msg-content'
import { WLBuildMsgRet } from 'proto/pb-wrapper-data'
import {
  WL_AudioMsgData,
  WL_IDbAudioData,
  WL_IDbExtension,
  WL_IDbExtensionInfo,
  WL_IDbFileData,
  WL_IDbFriend,
  WL_IDbGroup,
  WL_IDbGroupAuthType,
  WL_IDbGroupMember,
  WL_IDbGroupPublicType,
  WL_IDbGroupType,
  WL_IDbLocationInfo,
  WL_IDbLocationShared,
  WL_IDbMsgData,
  WL_IDbMsgDataStatus,
  WL_IDbMsgDataType,
  WL_MediaMsgType,
  WL_MsgBase,
  WL_IDbNotification,
  WL_IDbServiceSessionInfo,
  WL_IDbServiceStaffInfo,
  WL_IDbSession,
  WL_IDbSessionExtra,
  WL_IDbSessionSetting,
  WL_IDbSessionSettingParams,
  WL_IDbSessionType,
  WL_GroupProfileResolver,
  WL_Profile,
  WL_ProfileResolver,
  WL_SessionProfileResolver,
  WL_SessionProfileUpdate,
  WL_IDbSettingID,
  WL_IDbUserInfo,
  isGroupSessionType,
  isIndividualSessionType,
} from 'db/db-data'
import { WLConfig } from 'main/config'
import { dbEnum } from 'db/db-enum'
import { createLogger } from 'log/logger'
import { fetchAudioDataFromUrl, getMsgDataIdByCombo } from 'main/utils'
import { isCallable, isNumber, isRecord, isString } from 'main/type-guards'
import { createLoginModule } from 'main/login'
import { createSessionModule } from 'main/session'
import { createFriendModule } from 'main/friend'
import { createGroupModule } from 'main/group'
import { createLocationModule } from 'main/location'
import { createUserModule } from 'main/user'
import { WeilaDB } from 'db/db'
import { TinyEmitter } from 'tiny-emitter'
import {
  WL_AnswerStatus,
  WL_DataPrepareInd,
  WL_DataPrepareState,
  WL_ExtEventCallback,
  WL_ExtEventID,
  WL_ExtEventPayload,
  WL_PttAudioPlaySource,
  WL_PttAudioPlayState,
  WL_SubscribeMap,
  WL_SubscribeTopic,
} from 'main/external-data'
import { AliOssHelper } from 'main/ali-oss'
import { TextMsgDataParser } from 'proto/pb-textmsg-parser'
import { createBusinessModule } from 'main/business'

const log = createLogger('CORE')

interface WL_SubscribeRequest {
  topic: WL_SubscribeTopic
  callback: WL_SubscribeMap[WL_SubscribeTopic]['callback']
  options?: WL_SubscribeMap[WL_SubscribeTopic]['options']
}

function isSessionListRequest(request: WL_SubscribeRequest): request is WL_SubscribeRequest & {
  topic: 'sessionList'
  callback: WL_SubscribeMap['sessionList']['callback']
  options?: WL_SubscribeMap['sessionList']['options']
} {
  return request.topic === 'sessionList'
}

function isMessagesRequest(request: WL_SubscribeRequest): request is WL_SubscribeRequest & {
  topic: 'messages'
  callback: WL_SubscribeMap['messages']['callback']
  options?: WL_SubscribeMap['messages']['options']
} {
  return request.topic === 'messages'
}

function isDataPrepareInd(value: unknown): value is WL_DataPrepareInd {
  if (!isRecord(value)) return false

  return isNumber(value.state) && 'msg' in value
}

function isMsgData(value: unknown): value is WL_IDbMsgData {
  return (
    typeof value === 'object' &&
    value !== null &&
    'sessionId' in value &&
    'sessionType' in value &&
    'msgId' in value &&
    'msgType' in value
  )
}

export interface WL_InitOptions {
  appId?: string
  appKey?: string
  webSock?: string
}

export interface WL_LoginOptions {
  md5?: boolean
}

export type WL_FileUploader = (file: File, fileName: string) => Promise<string>

async function weila_getMsgData(comboId: string): Promise<WL_IDbMsgData | undefined> {
  return WeilaDB.getInstance().getMsgData(comboId)
}

async function weila_getGroupMembers(groupId: string): Promise<WL_IDbGroupMember[]> {
  return WeilaDB.getInstance().getGroupMembers(groupId)
}

async function weila_getAllGroups(): Promise<WL_IDbGroup[]> {
  return WeilaDB.getInstance().getGroups()
}

async function weila_getGroupAdminMembers(groupId: string): Promise<WL_IDbGroupMember[]> {
  return WeilaDB.getInstance().getGroupAdminMembers(groupId)
}

async function weila_getUserInfos(userIdList: number[]): Promise<WL_IDbUserInfo[]> {
  return WeilaDB.getInstance().getUserInfos(userIdList)
}

async function weila_getFriends(userIds?: number[]): Promise<WL_IDbFriend[]> {
  return WeilaDB.getInstance().getFriends(userIds)
}

async function weila_getSessionFromDb(
  sessionId: string,
  sessionType: number,
): Promise<WL_IDbSession | undefined> {
  return WeilaDB.getInstance().getSession(sessionId, sessionType)
}

async function weila_clearSession(sessionId: string, sessionType: number): Promise<boolean> {
  await WeilaDB.getInstance().delMsgDatas(sessionId, sessionType)

  return true
}

async function weila_getSessionSetting(
  sessionId: string,
  sessionType: number,
): Promise<WL_IDbSessionSetting | undefined> {
  return WeilaDB.getInstance().getSessionSetting(sessionId, sessionType)
}

async function weila_getSessionSettings(): Promise<WL_IDbSessionSetting[]> {
  return WeilaDB.getInstance().getSessionSettings()
}

async function weila_updateSessionSetting(
  sessionId: string,
  sessionType: number,
  settingParam: WL_IDbSessionSettingParams,
): Promise<boolean> {
  return WeilaDB.getInstance().updateSessionSetting(sessionId, sessionType, settingParam)
}

async function weila_getAllTypeNotifications(): Promise<WL_IDbNotification[]> {
  return WeilaDB.getInstance().getAllNotifications()
}

async function weila_updateNotification(notification: WL_IDbNotification): Promise<number> {
  return WeilaDB.getInstance().putNotification(notification)
}

async function weila_updateMsgData(msgData: WL_IDbMsgData): Promise<string> {
  return WeilaDB.getInstance().putMsgData(msgData)
}

async function weila_putExtension(extensionInfo: WL_IDbExtensionInfo): Promise<number> {
  return WeilaDB.getInstance().putExtension(extensionInfo)
}

async function weila_getStaffInfos(userIds: number[]): Promise<WL_IDbServiceStaffInfo[]> {
  return WeilaDB.getInstance().getServiceStaffs(userIds)
}

function weila_getServiceSessionId(serviceId: number, customerId: number): string {
  return new Long(customerId, serviceId).toString(10)
}

async function weila_fetchAudioData(url: string): Promise<WL_IDbAudioData | undefined> {
  return fetchAudioDataFromUrl(url)
}

async function weila_get_token(): Promise<string> {
  const tokenItem = await WeilaDB.getInstance().getSettingItem(WL_IDbSettingID.SETTING_LOGIN_TOKEN)

  return isString(tokenItem?.data) ? tokenItem.data : ''
}

export function createWeilaCore() {
  const maxRetryLoginTimes = 2
  const emitter = new TinyEmitter()
  let isLoginReady = false
  const resolvingSessionProfileKeys = new Set<string>()
  let loginUserInfo: WL_IDbUserInfo | undefined
  let profileResolver: WL_ProfileResolver | undefined
  let groupProfileResolver: WL_GroupProfileResolver | undefined
  let sessionProfileResolver: WL_SessionProfileResolver | undefined
  let fileUploader: WL_FileUploader | undefined
  const pbMsgHandlerList = new Map<number, WL_PbMsgHandler>()
  const network = new Network()

  let mainFsmService: MainActor

  const pbDispatcher = new WeilaPbDispatcher((reqData) => {
    sendNetworkEvent(WL_NetworkEventID.NET_SEND_DATA_EVT, reqData)
  })

  const networkGateway = new WeilaNetworkGateway({
    sendToFsm: (event) => mainFsmService.send(event),
    dispatcher: pbDispatcher,
    pbMsgHandlers: pbMsgHandlerList,
  })

  network.addEventListener('message', onNetworkMessage)

  const coreInterface: WL_CoreInterface = {
    sendExtEvent,
    sendPbMsg,
    rspPbMsg,
    registerPbMsgHandler,
    executeCoreFunc,
    getLoginUserInfo,
  }

  const loginModule = createLoginModule(coreInterface)
  const friendModule = createFriendModule(coreInterface)
  const groupModule = createGroupModule(coreInterface)
  const businessModule = createBusinessModule(coreInterface)
  const sessionModule = createSessionModule(coreInterface)
  const locationModule = createLocationModule(coreInterface)
  const userModule = createUserModule(coreInterface)

  const mainFsmMachine = createMainFsmMachine({
    loadResource: () => WLConfig.loadResource(),
    sendNetworkEvent: (event, data) => sendNetworkEvent(event, data),
    sendExtEvent: (event, data) => sendExtEvent(event, data),
    sendToFsm: (event) => mainFsmService.send(event),
    setLoginUserInfo: (userInfo) => {
      loginUserInfo = userInfo
    },
    setLoginReady: (ready) => {
      isLoginReady = ready
    },
    requestLogout: () => weila_logout(),
    checkWaitingTimeouts: () => pbDispatcher.checkTimeouts(),
    rejectAll: (reason) => pbDispatcher.rejectAll(reason),
    maxRetryLoginTimes,
    loginModule,
    friendModule,
    groupModule,
    businessModule,
    sessionModule,
  })

  mainFsmService = createActor(mainFsmMachine, { input: { loginParam: null } })

  const previousState = { current: mainFsmService.getSnapshot() }
  mainFsmService.subscribe((state) => {
    log.info(
      '从状态:%s ===> 状态:%s',
      JSON.stringify(previousState.current.value),
      JSON.stringify(state.value),
    )
    previousState.current = state
  })
  mainFsmService.start()

  function sendExtEvent(event: WL_ExtEventID, data: WL_ExtEventPayload): void {
    emitter.emit('ext_event', event, data)
  }

  function getLoginUserInfo(): WL_IDbUserInfo {
    if (!loginUserInfo) {
      throw new Error('尚未登录，无法获取用户信息')
    }

    return loginUserInfo
  }

  function registerPbMsgHandler(serviceId: number, handler: WL_PbMsgHandler): void {
    pbMsgHandlerList.set(serviceId, handler)
  }

  function rspPbMsg(seq: number, resultCode: number, data: WL_PbMsgResponse): void {
    pbDispatcher.rspPbMsg(seq, resultCode, data)
  }

  async function executeCoreFunc<T = unknown>(funcName: string, ...argvs: unknown[]): Promise<T> {
    const method = isRecord(api) ? api[funcName] : undefined

    if (isCallable(method)) {
      // SAFETY: the caller names the function and every weila_* method keeps its promise contract for that name.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- a dynamic dispatch cannot restate T
      return method.call(api, ...argvs) as Promise<T>
    }

    return Promise.reject(new Error('Not Support Function:' + funcName))
  }

  function sendPbMsg<T extends WL_PbMsgResponse = WL_PbMsgResponse>(
    buildPbMsg: WLBuildMsgRet,
    timeout?: number,
  ): Promise<T> {
    return pbDispatcher.sendPbMsg<T>(buildPbMsg, timeout)
  }

  function sendNetworkEvent(eventId: WL_NetworkEventID, eventData: WL_NetworkEventPayload) {
    const netEvent: WL_NetworkEvent = { eventId, eventData }
    network?.postMessage(netEvent, [])
  }

  function onNetworkMessage(event: MessageEvent<WL_NetworkEvent>) {
    networkGateway.onNetworkMessage(event)
  }

  function weila_onEvent(callback: WL_ExtEventCallback): void {
    emitter.on('ext_event', callback)
  }

  async function weila_init(options?: WL_InitOptions): Promise<boolean> {
    const { appId, appKey, webSock } = options ?? {}

    if (webSock) {
      weila_setWebSock(webSock)
    }

    if (options && ('appId' in options || 'appKey' in options)) {
      if (!appId || !appKey) {
        return Promise.reject(new Error('appId and appKey must be provided together'))
      }

      WeilaDB.setAppAuthInfo(appId, appKey)
    }

    const snapshot = mainFsmService.getSnapshot()

    if (snapshot.matches('exception')) {
      return Promise.reject(new Error('初始化失败，请刷新页面重试'))
    }

    if (!snapshot.matches('uninit')) {
      return Promise.resolve(true)
    }

    return new Promise<boolean>((resolve, reject) => {
      const callback: WL_PromiseCallback<boolean> = { resolve, reject }
      mainFsmService.send({ type: fsmEvents.FSM_LOAD_RESOURCE_EVT, data: callback })
    })
  }

  async function weila_login(
    account: string,
    password: string,
    countryCode: string,
    options: WL_LoginOptions = {},
  ): Promise<WL_IDbUserInfo> {
    const snapshot = mainFsmService.getSnapshot()

    if (!snapshot.matches('inited')) {
      return Promise.reject(new Error('当前状态无法登录:' + JSON.stringify(snapshot.value)))
    }

    return new Promise<WL_IDbUserInfo>((resolve, reject) => {
      const params: WL_LoginParam = {
        retryCount: 0,
        callback: {
          resolve: (value) => {
            if (value === undefined) {
              reject(new Error('登录响应缺少用户信息'))

              return
            }

            resolve(value)
          },
          reject,
        },
        account,
        password,
        countryCode,
        md5: options.md5 ?? true,
      }

      mainFsmService.send({ type: fsmEvents.FSM_LOGIN_SERVER_EVT, data: params })
    })
  }

  async function weila_audioInit(): Promise<boolean> {
    return sessionModule.initAudioSystem()
  }

  async function weila_playSingle(audioMsgData: WL_IDbMsgData): Promise<boolean> {
    const playable = await sessionModule.prepareSinglePlayback(audioMsgData)

    if (!playable) {
      notifySinglePlayFailed(audioMsgData)

      return false
    }

    return sessionModule.playSingleAudioItem(playable)
  }

  function notifySinglePlayFailed(msgData: WL_IDbMsgData): void {
    sendExtEvent(WL_ExtEventID.WL_EXT_PTT_PLAY_IND, {
      msgData,
      indData: {
        source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_SINGLE,
        state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END,
      },
    })
  }

  function weila_stopSingle(): Promise<void> {
    return sessionModule.stopPlayAudio()
  }

  function weila_pauseSingle(): void {
    sessionModule.pausePlayAudio()
  }

  function weila_resumeSingle(): void {
    sessionModule.resumePlayAudio()
  }

  function weila_getSinglePlayProgress(): Promise<number> {
    return sessionModule.getSinglePlayProgressMs()
  }

  async function weila_playHistoryList(audioMsgDatas: WL_IDbMsgData[]): Promise<boolean> {
    const audioMessages = audioMsgDatas.filter(
      (value): value is WL_AudioMsgData =>
        value.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE &&
        value.status !== WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR,
    )

    for (const msgData of audioMessages) {
      const audioData = msgData.audioData

      if (!audioData.data && audioData.audioUrl) {
        const audioUrl = audioData.audioUrl.replace(/^http(?!s)/, 'https')
        const fetched = await weila_fetchAudioData(audioUrl)

        if (fetched) {
          msgData.audioData = fetched
        } else {
          msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR
        }

        await WeilaDB.getInstance().putMsgData(msgData)
      }
    }

    const playable = audioMessages.filter(
      (value) => value.status !== WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_ERR,
    )

    return sessionModule.playHistoryAudioItems(playable)
  }

  async function weila_getMsgDatas(
    sessionId: string,
    sessionType: number,
    fromMsgId: number,
    count: number,
  ): Promise<WL_IDbMsgData[]> {
    const result = await sessionModule.getMsgDatas(sessionId, sessionType, fromMsgId, count)

    return (result ?? []).toReversed()
  }

  async function weila_requestTalk(sessionId: string, sessionType: number): Promise<boolean> {
    return sessionModule.requestTalk(sessionId, sessionType)
  }

  async function weila_releaseTalk(): Promise<boolean> {
    return sessionModule.releaseTalk()
  }

  async function weila_logout(): Promise<boolean> {
    sessionModule.clearActiveSessionState()

    mainFsmService.send({ type: 'FSM_LOGOUT_EVT' })

    return true
  }

  async function weila_getGroup(groupId: string): Promise<WL_IDbGroup | undefined> {
    let group = await WeilaDB.getInstance().getGroup(groupId)

    if ((group?.name && group.avatar) || !groupProfileResolver) {
      return group
    }

    const profile = await resolveGroupProfile(groupId)

    if (!profile?.name && !profile?.avatar) {
      return group
    }

    group = {
      ...group,
      groupId,
      groupNum: group?.groupNum || groupId,
      groupType: group?.groupType ?? WL_IDbGroupType.GROUP_TEMP,
      groupClass: group?.groupClass ?? 0,
      name: profile.name || group?.name || groupId,
      pinyinName: group?.pinyinName || '',
      avatar: profile.avatar || group?.avatar || '',
      memberCount: group?.memberCount ?? 0,
      memberLimit: group?.memberLimit ?? 0,
      memberVersion: group?.memberVersion ?? 0,
      version: group?.version ?? 0,
      ownerId: group?.ownerId ?? 0,
      speechEnable: group?.speechEnable ?? false,
      audioQuality: group?.audioQuality ?? 0,
      authType: dbEnum<WL_IDbGroupAuthType>(group?.authType),
      publicType: dbEnum<WL_IDbGroupPublicType>(group?.publicType),
      burstType: group?.burstType ?? 0,
      created: group?.created ?? 0,
    }
    await WeilaDB.getInstance().putGroup(group)

    return group
  }

  async function weila_getGroupFromServer(groupId: string): Promise<WL_IDbGroup | undefined> {
    return await groupModule.getGroupFromServer(groupId)
  }

  async function weila_changeGroupOwner(groupId: string, ownerUserId: number): Promise<boolean> {
    return groupModule.changeGroupOwner(groupId, ownerUserId)
  }

  async function weila_quitGroup(groupId: string): Promise<boolean> {
    return groupModule.quitGroup(groupId)
  }

  async function weila_quitGroupsForDevice(
    groupIds: string[],
    subUserId: number,
  ): Promise<boolean> {
    for (const groupId of groupIds) {
      await groupModule.quitGroup(groupId, subUserId)
    }

    return true
  }

  async function weila_deleteMembers(groupId: string, memberUserIds: number[]): Promise<boolean> {
    return groupModule.deleteGroupMembers(groupId, memberUserIds)
  }

  async function weila_changeMemberType(
    groupId: string,
    memberUserId: number,
    memberType: number,
  ): Promise<boolean> {
    return groupModule.changeMemberType(groupId, memberUserId, memberType)
  }

  async function weila_inviteUserJoinGroup(groupId: string, userIds: number[]): Promise<boolean> {
    return groupModule.inviteUser(groupId, userIds)
  }

  async function weila_addDeviceMembers(groupId: string, userIds: number[]): Promise<number[]> {
    return groupModule.addSubDeviceMember(groupId, userIds)
  }

  async function weila_getUserInfo(userId: number): Promise<WL_IDbUserInfo | undefined> {
    let userInfo = await WeilaDB.getInstance().getUser(userId)

    const hasResolvedProfile = Boolean(
      userInfo?.nick &&
      userInfo.avatar &&
      userInfo.weilaNum &&
      userInfo.weilaNum !== String(userId),
    )

    if (hasResolvedProfile || !profileResolver) {
      return userInfo
    }

    const profile = await resolveProfile(userId)

    if (!profile?.name && !profile?.avatar && !profile?.weilaNum) {
      return userInfo
    }

    const weilaNum =
      profile.weilaNum ||
      (userInfo?.weilaNum && userInfo.weilaNum !== String(userId) ? userInfo.weilaNum : '')

    userInfo = {
      ...userInfo,
      userId,
      weilaNum,
      sex: userInfo?.sex ?? 0,
      nick: profile.name || userInfo?.nick || String(userId),
      pinyinName: userInfo?.pinyinName || '',
      avatar: profile.avatar || userInfo?.avatar || '',
      status: userInfo?.status ?? 0,
      userType: userInfo?.userType ?? 0,
      created: userInfo?.created ?? 0,
    }
    await WeilaDB.getInstance().putUserInfo(userInfo)

    return userInfo
  }

  function weila_getSession(sessionId: string, sessionType: number): WL_IDbSession | undefined {
    const sessionList = sessionModule.getSessionList()

    const index = sessionList.findIndex((value) => {
      return (
        value.sessionId === sessionId &&
        value.sessionType === dbEnum<WL_IDbSessionType>(sessionType)
      )
    })

    return index !== -1 ? sessionList[index] : undefined
  }

  function weila_getSessions(): WL_IDbSession[] {
    return sessionModule.getSessionList()?.slice()
  }

  async function weila_getSessionsFromDb(): Promise<WL_IDbSession[]> {
    const sessions = await WeilaDB.getInstance().getSessions()

    for (const session of sessions) {
      if (!session.lastMsgData) {
        const lastMsg = await WeilaDB.getInstance().getLastMsgData(
          session.sessionId,
          session.sessionType,
        )

        if (lastMsg) {
          session.lastMsgData = lastMsg
        }
      }
    }

    sessions.forEach((session) => {
      void resolveSessionProfile(session)
    })

    return sessions
  }

  function weila_refreshSessionList(): void {
    sendExtEvent(WL_ExtEventID.WL_EXT_SESSION_UPDATED_IND, undefined)
  }

  async function resolveSessionProfile(session: WL_IDbSession): Promise<void> {
    const key = `${session.sessionId}_${session.sessionType}`

    if (resolvingSessionProfileKeys.has(key)) return

    resolvingSessionProfileKeys.add(key)

    try {
      let profile: WL_SessionProfileUpdate | null | undefined

      if (isIndividualSessionType(session.sessionType)) {
        const userProfile = await resolveProfile(Number(session.sessionId))
        profile = userProfile
          ? {
              sessionName: userProfile.name,
              sessionAvatar: userProfile.avatar,
            }
          : null
      } else if (isGroupSessionType(session.sessionType)) {
        const groupProfile = await resolveGroupProfile(session.sessionId)
        profile = groupProfile
          ? {
              sessionName: groupProfile.name,
              sessionAvatar: groupProfile.avatar,
              memberCount: groupProfile.memberCount,
              extra: groupProfile.extra,
            }
          : null
      } else if (sessionProfileResolver) {
        profile = await sessionProfileResolver(session)
      }

      const sessionName = profile?.sessionName?.trim()

      if (!sessionName) return

      await weila_updateSessionProfile(session.sessionId, session.sessionType, {
        ...profile,
        sessionName,
      })
    } catch (err) {
      log.error('补全会话资料失败:', err)
    } finally {
      resolvingSessionProfileKeys.delete(key)
    }
  }

  async function resolveProfile(userId: number): Promise<WL_Profile | null | undefined> {
    if (!profileResolver || !Number.isFinite(userId)) return null

    try {
      return await profileResolver(userId)
    } catch (err) {
      log.error('补全用户资料失败:', err)

      return null
    }
  }

  async function resolveGroupProfile(groupId: string): Promise<WL_Profile | null | undefined> {
    if (!groupProfileResolver) return null

    try {
      return await groupProfileResolver(groupId)
    } catch (err) {
      log.error('补全群资料失败:', err)

      return null
    }
  }

  function weila_setProfileResolver(resolver?: WL_ProfileResolver): void {
    profileResolver = resolver
  }

  function weila_setGroupProfileResolver(resolver?: WL_GroupProfileResolver): void {
    groupProfileResolver = resolver
  }

  function weila_setSessionProfileResolver(resolver?: WL_SessionProfileResolver): void {
    sessionProfileResolver = resolver
  }

  function weila_setFileUploader(uploader?: WL_FileUploader): void {
    fileUploader = uploader
  }

  async function uploadFileToCache(
    sessionId: string,
    sessionType: number,
    fileName: string,
    data: File,
  ): Promise<string> {
    if (fileUploader) {
      const url = await fileUploader(data, fileName)

      if (!url) {
        throw new Error('上传失败: 上传接口未返回文件地址')
      }

      return url
    }

    const result = await AliOssHelper.getInstance().uploadToCache(
      loginUserInfo!.userId,
      sessionId,
      sessionType,
      fileName,
      data,
    )

    if (result.statusCode !== 200) {
      throw new Error('上传失败:' + result.statusCode)
    }

    return result.remoteUrl
  }

  async function weila_updateSessionProfile(
    sessionId: string,
    sessionType: number,
    profile: WL_SessionProfileUpdate,
  ): Promise<WL_IDbSession | undefined> {
    return sessionModule.updateSessionProfile(sessionId, sessionType, profile)
  }

  async function weila_deleteSession(sessionId: string, sessionType: number): Promise<boolean> {
    return sessionModule.deleteSession(sessionId, sessionType)
  }

  async function weila_setSessionMsgRead(
    sessionId: string,
    sessionType: number,
    msgId: number,
  ): Promise<boolean> {
    return sessionModule.setSessionMsgRead(sessionId, sessionType, msgId)
  }

  async function weila_setActiveSession(sessionId: string, sessionType: number): Promise<boolean> {
    return sessionModule.setActiveSession(sessionId, sessionType)
  }

  function weila_clearActiveSession(): void {
    sessionModule.clearActiveSessionState()
  }

  async function weila_startNewSession(
    sessionId: string,
    sessionType: number,
    extra?: WL_IDbSessionExtra,
  ): Promise<WL_IDbSession> {
    return sessionModule.startSession(sessionId, sessionType, extra)
  }

  async function weila_sendPttAudioData(
    sessionId: string,
    sessionType: number,
    audioData: Uint8Array,
  ): Promise<boolean> {
    if (!isLoginReady) {
      return Promise.reject('微喇状态不正确')
    }

    return sessionModule.sendPttMsgByData(sessionId, sessionType, audioData)
  }

  async function weila_withdrawMsg(
    sessionId: string,
    sessionType: number,
    msgId: number,
  ): Promise<boolean> {
    if (!isLoginReady) {
      return Promise.reject('微喇状态不正确')
    }

    return sessionModule.sendMsgData(
      sessionId,
      sessionType,
      msgId,
      WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE,
    )
  }

  async function weila_sendAudioMsg(
    sessionId: string,
    sessionType: number,
    audioUrl: string,
    frameCount?: number,
  ): Promise<boolean> {
    if (!isLoginReady) {
      return Promise.reject('微喇状态不正确')
    }

    return sessionModule.sendAudioMsg(sessionId, sessionType, audioUrl, frameCount)
  }

  async function weila_sendAudioMsgByData(
    sessionId: string,
    sessionType: number,
    audioData: WL_IDbAudioData,
  ): Promise<boolean> {
    if (!isLoginReady) {
      return Promise.reject('微喇状态不正确')
    }

    if (!audioData.data && !audioData.audioUrl) {
      return Promise.reject('音频数据不能为空')
    }

    return sessionModule.sendMsgData(
      sessionId,
      sessionType,
      audioData,
      WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
    )
  }

  async function weila_sendPTTByAudioData(
    sessionId: string,
    sessionType: number,
    audioData: Uint8Array,
  ): Promise<boolean> {
    if (!isLoginReady) {
      return Promise.reject('微喇状态不正确')
    }

    return sessionModule.sendPttPacketsByAudioData(sessionId, sessionType, audioData)
  }

  async function weila_sendTextMsg(
    sessionId: string,
    sessionType: number,
    text: string,
  ): Promise<boolean> {
    if (!isLoginReady) {
      return Promise.reject('微喇状态不正确')
    }

    const result = await sessionModule.sendMsgData(
      sessionId,
      sessionType,
      text,
      WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
    )

    return result
  }

  async function weila_sendPosition(
    sessionId: string,
    sessionType: number,
    position: WL_IDbLocationShared,
  ): Promise<boolean> {
    if (!isLoginReady) {
      return Promise.reject('微喇状态不正确')
    }

    return sessionModule.sendMsgData(
      sessionId,
      sessionType,
      position,
      WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE,
    )
  }

  async function weila_sendFileInfo(
    sessionId: string,
    sessionType: number,
    filename: string,
    data: File,
    msgType: WL_MediaMsgType,
  ): Promise<boolean> {
    if (!isLoginReady) {
      return Promise.reject('微喇状态不正确')
    }

    const lastMsgData = await WeilaDB.getInstance().getLastMsgData(sessionId, sessionType)

    const seqSetting = await WeilaDB.getInstance().getSettingItem(
      WL_IDbSettingID.SETTING_MSG_SENDING_SEQ,
    )

    let index = filename.lastIndexOf('\\')

    if (index === -1) {
      index = filename.lastIndexOf('/')
    }

    const fileName = index !== -1 ? filename.substring(index + 1) : filename

    const fileInfo: WL_IDbFileData = {
      fileName,
      fileUrl: '',
      fileThumbnail: TextMsgDataParser.getExtendFileFormatUrl(fileName),
      fileSize: data.size,
    }

    const base: WL_MsgBase = {
      combo_id: '',
      msgId: lastMsgData ? lastMsgData.msgId + 1 : 0,
      sessionType,
      sessionId,
      status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENDING,
      senderId: getLoginUserInfo().userId,
      created: new Date().getTime() / 1000,
      autoReply: 0,
    }

    const content = createMediaMsgContent(msgType, fileInfo)

    const msgData: WL_IDbMsgData = { ...base, ...content }

    const sendSeq = isNumber(seqSetting?.data) ? seqSetting.data : 0
    msgData.combo_id = getMsgDataIdByCombo(msgData, sendSeq)

    if (seqSetting) {
      seqSetting.data = sendSeq + 1
      await WeilaDB.getInstance().putSettingItem(seqSetting)
    }

    await WeilaDB.getInstance().putMsgData(msgData)
    sendExtEvent(WL_ExtEventID.WL_EXT_MSG_SEND_IND, msgData)

    try {
      fileInfo.fileUrl = await uploadFileToCache(
        sessionId,
        sessionType,
        fileInfo.fileName || filename,
        data,
      )
    } catch (error) {
      log.error('上传文件失败:', error)
      msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_UNSENT
      await WeilaDB.getInstance().putMsgData(msgData)
      sendExtEvent(WL_ExtEventID.WL_EXT_MSG_SEND_IND, msgData)

      return Promise.reject(error)
    }

    return sessionModule.sendMsgData(sessionId, sessionType, fileInfo, msgType, msgData)
  }

  async function weila_sendImage(
    sessionId: string,
    sessionType: number,
    imageName: string,
    image: File,
  ): Promise<boolean> {
    return weila_sendFileInfo(
      sessionId,
      sessionType,
      imageName,
      image,
      WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE,
    )
  }

  async function weila_sendFile(
    sessionId: string,
    sessionType: number,
    filename: string,
    fileData: File,
  ): Promise<boolean> {
    return weila_sendFileInfo(
      sessionId,
      sessionType,
      filename,
      fileData,
      WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE,
    )
  }

  async function weila_sendVideo(
    sessionId: string,
    sessionType: number,
    videoName: string,
    video: File,
  ): Promise<boolean> {
    return weila_sendFileInfo(
      sessionId,
      sessionType,
      videoName,
      video,
      WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE,
    )
  }

  async function weila_getLocation(
    sessionId: string,
    sessionType: number,
  ): Promise<WL_IDbLocationInfo[]> {
    return locationModule.getLocation(sessionId, sessionType)
  }

  async function weila_answerGroupJoin(
    groupId: string,
    joinId: number,
    answerStatus: number,
  ): Promise<boolean> {
    return groupModule.answerGroupJoin(groupId, joinId, answerStatus)
  }

  async function weila_inviteFriend(
    inviteeId: number,
    detail: string,
    remark: string,
  ): Promise<boolean> {
    return friendModule.inviteFriend(inviteeId, detail, remark)
  }

  async function weila_getOnlineFriends(): Promise<WL_IDbFriend[]> {
    return friendModule.getOnlineFriends()
  }

  async function weila_inviteFriendsForDevice(
    inviteeIds: number[],
    subUserId: number,
    detail: string,
  ): Promise<boolean> {
    return friendModule.inviteFriendsForDevice(inviteeIds, subUserId, detail)
  }

  async function weila_deleteFriendsForDevice(
    userIds: number[],
    subUserId: number,
  ): Promise<boolean> {
    return friendModule.deleteFriends(userIds, subUserId)
  }

  async function weila_deleteFriends(userIds: number[]): Promise<boolean> {
    return friendModule.deleteFriends(userIds)
  }

  async function weila_answerFriendInvite(
    inviterUserId: number,
    answerStatus: number,
    info: string,
  ): Promise<boolean> {
    return friendModule.answerFriendInvite(inviterUserId, answerStatus, info)
  }

  async function weila_answerGroupInvitation(
    groupId: string,
    invitorId: number,
    status: number,
  ): Promise<boolean> {
    return groupModule.answerGroupInvitation(groupId, invitorId, status)
  }

  async function weila_createGroup(
    name: string,
    groupType: number,
    groupIcon: Blob | null,
    publicType: number,
    memberUserIdList: number[],
  ): Promise<WL_IDbGroup> {
    let avatar = ''

    if (groupIcon) {
      try {
        const uploadResult = await AliOssHelper.getInstance().uploadToAvatar(
          getLoginUserInfo().userId,
          true,
          groupIcon,
          100,
          100,
        )

        if (uploadResult.statusCode === 200) {
          avatar = uploadResult.remoteUrl
        }

        log.info('上传头像成功:', uploadResult)
      } catch (e) {
        log.info('上传头像失败:', e)
        avatar = ''
      }
    }

    const groupInfo = await groupModule.createGroup(
      name,
      groupType,
      avatar,
      publicType,
      memberUserIdList,
    )

    if (!groupInfo) {
      return Promise.reject(new Error('创建群组失败'))
    }

    if (dbEnum<WL_IDbGroupType>(groupType) === WL_IDbGroupType.GROUP_TEMP) {
      await weila_startNewSession(groupInfo.groupId, WL_IDbSessionType.SESSION_GROUP_TYPE)
    }

    return groupInfo
  }

  async function weila_joinGroup(
    groupId: string,
    detail?: string,
    password?: string,
  ): Promise<boolean> {
    return groupModule.joinGroup(groupId, detail, password)
  }

  async function weila_searchUserInfos(key: string): Promise<WL_IDbUserInfo[]> {
    return userModule.searchUserByNumber(key)
  }

  async function weila_dismissGroup(groupId: string): Promise<boolean> {
    return groupModule.dismissGroup(groupId)
  }

  async function weila_getOnlineMemberIds(groupId: string): Promise<number[]> {
    return groupModule.getGroupOnlineMembers(groupId)
  }

  async function weila_uploadImageCache(
    sessionId: string,
    sessionType: number,
    imageFile: File,
  ): Promise<string> {
    const name = new Date().toTimeString() + '_map.png'
    const url = await uploadFileToCache(sessionId, sessionType, name, imageFile)
    log.info('weila_uploadImageCache', url)

    return url
  }

  async function weila_getExtensions(): Promise<WL_IDbExtension[]> {
    return loginModule.getExtensionList()
  }

  async function weila_getDeviceSubGroups(subUserId: number): Promise<WL_IDbGroup[]> {
    return groupModule.getDeviceSubGroups(subUserId)
  }

  async function weila_getDeviceSubFriends(subUserId: number): Promise<WL_IDbFriend[]> {
    return friendModule.getDeviceSubFriends(subUserId)
  }

  async function weila_setDeviceConfig(
    cfgKey: string,
    cfgValue: string,
    subUserId: number,
  ): Promise<string> {
    return loginModule.setDeviceConfig(cfgKey, cfgValue, subUserId)
  }

  async function weila_bindDevice(verifyCode: string): Promise<number> {
    return loginModule.bindDevice(verifyCode)
  }

  async function weila_unbindDevice(deviceUserId: number): Promise<number> {
    return loginModule.unbindDevice(deviceUserId)
  }

  function weila_playNext() {
    return sessionModule.playNext()
  }

  async function weila_getServiceSession(
    sessionId: string,
  ): Promise<WL_IDbServiceSessionInfo | undefined> {
    const db = WeilaDB.getInstance()
    const serviceSession = await db.getServiceSession(sessionId)

    if (serviceSession) {
      const service = await db.getService(serviceSession.serviceId)

      if (service) {
        return {
          service,
          serviceSession,
          staffs: await db.getServiceStaffs(serviceSession.staffIds),
          customer: await db.getUser(serviceSession.customerId),
        }
      }
    }

    return businessModule.getSessionServiceFromServer(sessionId)
  }

  async function weila_staffAcceptSession(sessionId: string): Promise<boolean> {
    return businessModule.staffAcceptSession(sessionId)
  }

  async function weila_staffExitSession(sessionId: string): Promise<boolean> {
    return businessModule.staffExitSession(sessionId)
  }

  async function weila_staffCloseSession(sessionId: string): Promise<boolean> {
    return businessModule.staffCloseSession(sessionId)
  }

  async function weila_staffSessionInvite(
    sessionId: string,
    userIds: number[],
    content?: string,
  ): Promise<boolean> {
    return businessModule.staffSessionInvite(sessionId, userIds, content)
  }

  async function weila_staffAnswerSessionInvite(
    sessionId: string,
    status: WL_AnswerStatus,
  ): Promise<boolean> {
    return businessModule.staffAnswerSessionInvite(sessionId, status)
  }

  async function weila_staffRemoveSessionStaff(
    sessionId: string,
    staffIds: number[],
  ): Promise<boolean> {
    return businessModule.staffRemoveSessionStaff(sessionId, staffIds)
  }

  async function weila_staffSearchStaffs(
    serviceId: number,
    pageIndex: number,
    pageSize: number,
    staffClass?: number,
  ): Promise<WL_IDbServiceStaffInfo[]> {
    return businessModule.staffSearchStaffs(serviceId, pageIndex, pageSize, staffClass)
  }

  async function weila_staffResetSession(sessionId: string): Promise<boolean> {
    return businessModule.staffResetSession(sessionId)
  }

  function weila_setWebSock(webSock: string) {
    sendNetworkEvent(WL_NetworkEventID.NET_WEBSOCK_ADDR_SET_EVT, webSock)
  }

  function weila_offEvent(callback: WL_ExtEventCallback): void {
    emitter.off('ext_event', callback)
  }

  function weila_subscribe<T extends WL_SubscribeTopic>(
    topic: T,
    callback: WL_SubscribeMap[T]['callback'],
    options?: WL_SubscribeMap[T]['options'],
  ): () => void {
    const request: WL_SubscribeRequest = { topic, callback, options }

    if (isSessionListRequest(request)) {
      const cb = request.callback
      const opts = request.options

      const handler: WL_ExtEventCallback = (eventId, eventData) => {
        const isPrepareDone =
          eventId === WL_ExtEventID.WL_EXT_DATA_PREPARE_IND &&
          isDataPrepareInd(eventData) &&
          eventData.state === WL_DataPrepareState.PREPARE_SUCC_END

        if (
          isPrepareDone ||
          eventId === WL_ExtEventID.WL_EXT_NEW_SESSION_OPEN_IND ||
          eventId === WL_ExtEventID.WL_EXT_SESSION_UPDATED_IND
        ) {
          cb(weila_getSessions())
        }
      }

      emitter.on('ext_event', handler)

      if (opts?.immediately) {
        cb(weila_getSessions())
      }

      return () => {
        emitter.off('ext_event', handler)
      }
    } else if (isMessagesRequest(request)) {
      const opts = request.options
      const cb = request.callback
      const filter = opts?.filter

      const handler: WL_ExtEventCallback = (eventId, eventData) => {
        if (
          eventId === WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND ||
          eventId === WL_ExtEventID.WL_EXT_MSG_SEND_IND
        ) {
          const msgData = isMsgData(eventData) ? eventData : undefined

          if (
            msgData &&
            filter &&
            msgData.sessionId === filter.sessionId &&
            msgData.sessionType === filter.sessionType
          ) {
            cb(msgData)
          }
        }
      }

      emitter.on('ext_event', handler)

      if (opts?.immediately && filter) {
        void weila_getMsgDatas(filter.sessionId, filter.sessionType, 0, 20).then((msgs) => {
          for (const msg of msgs) {
            cb(msg)
          }
        })
      }

      return () => {
        emitter.off('ext_event', handler)
      }
    }

    log.error(`weila_subscribe: unknown topic '${topic}'`)

    return () => {}
  }

  const api = {
    sendExtEvent,
    executeCoreFunc,
    sendPbMsg,
    getLoginUserInfo,
    registerPbMsgHandler,
    rspPbMsg,
    sendNetworkEvent,
    onNetworkMessage,
    weila_onEvent,
    weila_init,
    weila_login,
    weila_audioInit,
    weila_playSingle,
    notifySinglePlayFailed,
    weila_stopSingle,
    weila_pauseSingle,
    weila_resumeSingle,
    weila_getSinglePlayProgress,
    weila_playHistoryList,
    weila_getMsgData,
    weila_getMsgDatas,
    weila_requestTalk,
    weila_releaseTalk,
    weila_logout,
    weila_getGroupMembers,
    weila_getGroup,
    weila_getGroupFromServer,
    weila_getAllGroups,
    weila_changeGroupOwner,
    weila_quitGroup,
    weila_quitGroupsForDevice,
    weila_deleteMembers,
    weila_getGroupAdminMembers,
    weila_changeMemberType,
    weila_inviteUserJoinGroup,
    weila_addDeviceMembers,
    weila_getUserInfo,
    weila_getUserInfos,
    weila_getFriends,
    weila_getSession,
    weila_getSessions,
    weila_getSessionFromDb,
    weila_getSessionsFromDb,
    weila_refreshSessionList,
    resolveSessionProfile,
    resolveProfile,
    resolveGroupProfile,
    weila_setProfileResolver,
    weila_setGroupProfileResolver,
    weila_setSessionProfileResolver,
    weila_setFileUploader,
    uploadFileToCache,
    weila_updateSessionProfile,
    weila_clearSession,
    weila_deleteSession,
    weila_setSessionMsgRead,
    weila_setActiveSession,
    weila_clearActiveSession,
    weila_getSessionSetting,
    weila_getSessionSettings,
    weila_updateSessionSetting,
    weila_startNewSession,
    weila_getAllTypeNotifications,
    weila_updateNotification,
    weila_sendPttAudioData,
    weila_withdrawMsg,
    weila_sendAudioMsg,
    weila_sendAudioMsgByData,
    weila_sendPTTByAudioData,
    weila_sendTextMsg,
    weila_sendPosition,
    weila_sendFileInfo,
    weila_sendImage,
    weila_sendFile,
    weila_sendVideo,
    weila_getLocation,
    weila_answerGroupJoin,
    weila_inviteFriend,
    weila_getOnlineFriends,
    weila_inviteFriendsForDevice,
    weila_deleteFriendsForDevice,
    weila_deleteFriends,
    weila_answerFriendInvite,
    weila_answerGroupInvitation,
    weila_createGroup,
    weila_joinGroup,
    weila_searchUserInfos,
    weila_dismissGroup,
    weila_getOnlineMemberIds,
    weila_updateMsgData,
    weila_uploadImageCache,
    weila_getExtensions,
    weila_putExtension,
    weila_getDeviceSubGroups,
    weila_getDeviceSubFriends,
    weila_setDeviceConfig,
    weila_bindDevice,
    weila_unbindDevice,
    weila_playNext,
    weila_getServiceSession,
    weila_staffAcceptSession,
    weila_staffExitSession,
    weila_staffCloseSession,
    weila_staffSessionInvite,
    weila_staffAnswerSessionInvite,
    weila_staffRemoveSessionStaff,
    weila_staffSearchStaffs,
    weila_staffResetSession,
    weila_getStaffInfos,
    weila_getServiceSessionId,
    weila_fetchAudioData,
    weila_setWebSock,
    weila_setAuthInfo: (appId: string, appKey: string) => {
      WeilaDB.setAppAuthInfo(appId, appKey)
    },
    weila_get_token,
    weila_offEvent,
    weila_subscribe,
  }

  return api
}

export type WeilaCore = ReturnType<typeof createWeilaCore>
