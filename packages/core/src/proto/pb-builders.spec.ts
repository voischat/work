import { describe, expect, it, vi } from 'vitest'
import Long from 'long'
import { WL } from 'proto/weilapb'
import {
  WLBuildMsgRet,
  WLChangeFriendInfo,
  WLChangeUserInfoData,
  WLGroupAttributeInfo,
  WLGroupMemberInfo,
  WLLocationControl,
  WLLocationInfo,
  WLSessionInfo,
} from 'proto/pb-wrapper-data'
import { WL_IDbFileData, WL_IDbLocationShared, WL_IDbMsgDataType, WL_IDbPttData } from 'db/db-data'
import { uint8Array2HexStr } from 'proto/pb-utils'
import WeilaMsgHeader from 'proto/pb-msg-header'
import { WeilaPbFriendWrapper } from 'proto/pb-friend-wrapper'
import { WeilaPbBusinessWrapper } from 'proto/pb-business-wrapper'
import { WeilaPBGroupWrapper } from 'proto/pb-group-wrapper'
import { WeilaPbLocationWrapper } from 'proto/pb-location-wrapper'
import { WeilaPBLoginWrapper } from 'proto/pb-login-wrapper'
import { WeilaPBSessionWrapper } from 'proto/pb-session-wrapper'
import { WeilaPbUserWrapper } from 'proto/pb-user-wrapper'

const L = (n: number) => Long.fromNumber(n)

const SESSION_ID = L(1001)
const GROUP_ID = L(2002)
const USER_ID = 42

const sessionInfo: WLSessionInfo = { sessionId: SESSION_ID, sessionType: 17 }

const groupAttribute: WLGroupAttributeInfo = { groupId: GROUP_ID, groupName: 'sdk-int' }

const groupMemberInfo: WLGroupMemberInfo = {
  userId: USER_ID,
  memberType: 1,
  createdTime: L(1),
}

const friendInfo: WLChangeFriendInfo = { remark: 'r', label: 'l', desc: 'd' }

const userInfo: WLChangeUserInfoData = { nick: 'sdk-int' }

const locationInfo: WLLocationInfo = {
  userId: USER_ID,
  clientType: 1,
  locationType: 1,
  latitude: 22.5,
  longitude: 114.05,
  speed: 0,
  altitude: 0,
  radius: 0,
  timestamp: L(1767225600000),
  direction: 0,
}

const locationControl: WLLocationControl = { status: true, frequency: 10, duration: 60 }

const fileInfo: WL_IDbFileData = { fileSize: 128, fileName: 'a.txt', fileUrl: 'https://x/y' }

const locationShared: WL_IDbLocationShared = {
  locationType: '1',
  latitude: 22.5,
  longitude: 114.05,
  name: 'n',
  address: 'a',
}

const pttData: WL_IDbPttData = {
  seq: 1,
  seqInPackage: 1,
  sourceType: 1,
  frameCount: 25,
  mark: 1,
  data: new Uint8Array(160),
}

const CASES: Array<[string, () => WLBuildMsgRet]> = [
  ['friend.getFriendInfo', () => WeilaPbFriendWrapper.buildGetFriendInfoReq(L(1))],
  ['friend.getFriendUserInfo', () => WeilaPbFriendWrapper.buildGetFriendUserInfoReq([USER_ID])],
  [
    'friend.getFriendInvitationInfo',
    () => WeilaPbFriendWrapper.buildGetFriendInvitationInfoReq(L(1)),
  ],
  ['friend.friendInvite', () => WeilaPbFriendWrapper.buildFriendInviteReq(USER_ID, 'hi')],
  [
    'friend.answerFriendInvite',
    () => WeilaPbFriendWrapper.buildAnswerFriendInviteReq(USER_ID, 1, 'ok'),
  ],
  ['friend.deleteFriend', () => WeilaPbFriendWrapper.buildDeleteFriendReq(USER_ID)],
  [
    'friend.changeFriendInfo',
    () => WeilaPbFriendWrapper.buildChangeFriendInfoReq(USER_ID, friendInfo),
  ],
  ['friend.getFriendBlacklist', () => WeilaPbFriendWrapper.buildGetFriendBlacklistReq(0, 20)],
  [
    'friend.changeFriendBlacklist',
    () => WeilaPbFriendWrapper.buildChangeFriendBlacklistReq([USER_ID], 1),
  ],
  ['friend.getOnlineFriends', () => WeilaPbFriendWrapper.buildGetOnlineFriendsReq()],
  ['friend.getSubFriendInfo', () => WeilaPbFriendWrapper.buildGetSubFriendInfoReq(USER_ID)],
  [
    'business.commonGetSessions',
    () => WeilaPbBusinessWrapper.buildCommonGetSessionsReq([SESSION_ID]),
  ],
  [
    'business.commonStaffInvite',
    () => WeilaPbBusinessWrapper.buildCommonStaffInviteReq(1, [USER_ID]),
  ],
  [
    'business.commonAnswerStaffInvite',
    () => WeilaPbBusinessWrapper.buildCommonAnswerStaffInviteReq(1, USER_ID, 1),
  ],
  ['business.commonGetStaffInvite', () => WeilaPbBusinessWrapper.buildCommonGetStaffInviteReq(0)],
  ['business.commonStaffExit', () => WeilaPbBusinessWrapper.buildCommonStaffExitReq(1)],
  [
    'business.commonStaffDelete',
    () => WeilaPbBusinessWrapper.buildCommonStaffDeleteReq(1, USER_ID),
  ],
  [
    'business.staffAcceptSession',
    () => WeilaPbBusinessWrapper.buildStaffAcceptSessionReq(SESSION_ID),
  ],
  ['business.staffExitSession', () => WeilaPbBusinessWrapper.buildStaffExitSessionReq(SESSION_ID)],
  [
    'business.staffCloseSession',
    () => WeilaPbBusinessWrapper.buildStaffCloseSessionReq(SESSION_ID),
  ],
  [
    'business.staffSessionInvite',
    () => WeilaPbBusinessWrapper.buildStaffSessionInviteReq(SESSION_ID, [USER_ID]),
  ],
  [
    'business.staffAnswerSessionInvite',
    () => WeilaPbBusinessWrapper.buildStaffAnswerSessionInviteReq(SESSION_ID, 1),
  ],
  [
    'business.staffRemoveSessionStaff',
    () => WeilaPbBusinessWrapper.buildStaffRemoveSessionStaffReq(SESSION_ID, [USER_ID]),
  ],
  ['business.staffSearchStaffs', () => WeilaPbBusinessWrapper.buildStaffSearchStaffsReq(1, 0, 20)],
  [
    'business.staffResetSession',
    () => WeilaPbBusinessWrapper.buildStaffResetSessionReq(SESSION_ID),
  ],
  ['group.getGroupVersion', () => WeilaPBGroupWrapper.buildGetGroupVersionReq()],
  ['group.getGroupAttribute', () => WeilaPBGroupWrapper.buildGetGroupAttributeReq(GROUP_ID)],
  [
    'group.createGroup',
    () => WeilaPBGroupWrapper.buildCreateGroupReq('sdk-int', 1, '', 1, 1, [USER_ID]),
  ],
  [
    'group.changeGroupAttribute',
    () => WeilaPBGroupWrapper.buildChangeGroupAttributeReq(groupAttribute),
  ],
  ['group.getGroupInfo', () => WeilaPBGroupWrapper.buildGetGroupInfoReq(GROUP_ID, 0)],
  ['group.getGroupOnlineMember', () => WeilaPBGroupWrapper.buildGetGroupOnlineMemberReq(GROUP_ID)],
  [
    'group.changeGroupMemberInfo',
    () => WeilaPBGroupWrapper.buildChangeGroupMemberInfoReq(GROUP_ID, groupMemberInfo),
  ],
  [
    'group.getGroupMemberInfo',
    () => WeilaPBGroupWrapper.buildGetGroupMemberInfoReq(GROUP_ID, [USER_ID]),
  ],
  ['group.delGroupMemebr', () => WeilaPBGroupWrapper.buildDelGroupMemebrReq(GROUP_ID, [USER_ID])],
  ['group.delGroup', () => WeilaPBGroupWrapper.buildDelGroupReq(GROUP_ID)],
  ['group.getGroupInvitation', () => WeilaPBGroupWrapper.buildGetGroupInvitationReq(L(0))],
  ['group.groupInvite', () => WeilaPBGroupWrapper.buildGroupInviteReq(GROUP_ID, [USER_ID])],
  [
    'group.groupAnswerInvite',
    () => WeilaPBGroupWrapper.buildGroupAnswerInviteReq(GROUP_ID, USER_ID, 1),
  ],
  ['group.groupGetJoinInfo', () => WeilaPBGroupWrapper.buildGroupGetJoinInfoReq(L(0), [GROUP_ID])],
  ['group.groupJoin', () => WeilaPBGroupWrapper.buildGroupJoinReq(GROUP_ID)],
  ['group.groupAnswerJoin', () => WeilaPBGroupWrapper.buildGroupAnswerJoinReq(GROUP_ID, 1, 1)],
  ['group.groupBroadcast', () => WeilaPBGroupWrapper.buildGroupBroadcastReq(GROUP_ID, 1)],
  ['group.groupGetBlacklist', () => WeilaPBGroupWrapper.buildGroupGetBlacklistReq(GROUP_ID, 0, 20)],
  [
    'group.groupChangeBlacklist',
    () => WeilaPBGroupWrapper.buildGroupChangeBlacklistReq(GROUP_ID, [USER_ID], 1),
  ],
  [
    'group.getGroupMemberChangeLog',
    () => WeilaPBGroupWrapper.buildGetGroupMemberChangeLogReq(GROUP_ID),
  ],
  ['group.getGroupNotice', () => WeilaPBGroupWrapper.buildGetGroupNoticeReq(GROUP_ID, L(0))],
  ['group.addGroupNotice', () => WeilaPBGroupWrapper.buildAddGroupNoticeReq(GROUP_ID, 'notice')],
  [
    'group.changeGroupNotice',
    () => WeilaPBGroupWrapper.buildChangeGroupNoticeReq(GROUP_ID, L(1), 'notice'),
  ],
  ['group.deleteGroupNotice', () => WeilaPBGroupWrapper.buildDeleteGroupNoticeReq(GROUP_ID, L(1))],
  ['group.getGroupDetail', () => WeilaPBGroupWrapper.buildGetGroupDetailReq(GROUP_ID)],
  [
    'group.getSubDeviceGroupAttributes',
    () => WeilaPBGroupWrapper.buildGetSubDeviceGroupAttributes(USER_ID),
  ],
  ['group.addSubMember', () => WeilaPBGroupWrapper.buildAddSubMemberReq(GROUP_ID, [USER_ID])],
  [
    'location.reportLocation',
    () => WeilaPbLocationWrapper.buildReportLocationReq(locationInfo, [sessionInfo], '102065', 1),
  ],
  [
    'location.getLocation',
    () => WeilaPbLocationWrapper.buildGetLocationReq(sessionInfo, [USER_ID]),
  ],
  [
    'location.locationControl',
    () => WeilaPbLocationWrapper.buildLocationControlReq(sessionInfo, locationControl, [USER_ID]),
  ],
  [
    'login.loginApp',
    () => WeilaPBLoginWrapper.buildLoginAppReq('70009790', 'pw', '0', '102065', 'key', false),
  ],
  ['login.logout', () => WeilaPBLoginWrapper.buildLogoutReq()],
  ['login.heartbeat', () => WeilaPBLoginWrapper.buildHeartbeatReq()],
  ['login.bindExtension', () => WeilaPBLoginWrapper.buildBindExtensionReq('123456')],
  ['login.unbindExtension', () => WeilaPBLoginWrapper.buildUnbindExtensionReq(USER_ID)],
  ['login.getExtensionInfo', () => WeilaPBLoginWrapper.buildGetExtensionInfoReq(USER_ID)],
  ['login.getExtensionList', () => WeilaPBLoginWrapper.buildGetExtensionListReq()],
  [
    'login.setExtensionConfig',
    () => WeilaPBLoginWrapper.buildSetExtensionConfig(USER_ID, 'k', 'v'),
  ],
  ['login.shutdownExtension', () => WeilaPBLoginWrapper.buildShutdownExtensionReq(USER_ID)],
  ['login.lockExtension', () => WeilaPBLoginWrapper.buildLockExtensionReq(USER_ID)],
  ['login.unlockExtension', () => WeilaPBLoginWrapper.buildUnlockExtensionReq(USER_ID)],
  ['login.getToken', () => WeilaPBLoginWrapper.buildGetTokenReq('token')],
  ['login.refreshToken', () => WeilaPBLoginWrapper.buildRefreshTokenReq()],
  ['session.getSession', () => WeilaPBSessionWrapper.buildGetSessionReq(L(0))],
  ['session.removeSession', () => WeilaPBSessionWrapper.buildRemoveSessionReq(SESSION_ID, 17)],
  ['session.msgRead', () => WeilaPBSessionWrapper.buildMsgReadReq(SESSION_ID, 17, 1)],
  [
    'session.msgGetUnRead',
    () => WeilaPBSessionWrapper.buildMsgGetUnReadReq(SESSION_ID, 17, 0, 100),
  ],
  ['session.msgGetMsg', () => WeilaPBSessionWrapper.buildMsgGetMsgReq(SESSION_ID, 17, 1, 10)],
  ['session.burstControl', () => WeilaPBSessionWrapper.buildBurstControlReq(SESSION_ID, 17, 1)],
  ['session.monitorControl', () => WeilaPBSessionWrapper.buildMonitorControlReq(1, 60, USER_ID)],
  [
    'session.msgData',
    () =>
      WeilaPBSessionWrapper.buildMsgDataReq(
        SESSION_ID,
        17,
        USER_ID,
        false,
        'hi',
        1,
        WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
      ),
  ],
  [
    'session.textSessionMsg',
    () => WeilaPBSessionWrapper.buildTextSessionMsgReq(SESSION_ID, 17, USER_ID, false, 'hi'),
  ],
  [
    'session.imageSessionMsg',
    () =>
      WeilaPBSessionWrapper.buildImageSessionMsgReq(
        SESSION_ID,
        17,
        USER_ID,
        false,
        'https://x/y.png',
      ),
  ],
  [
    'session.mediaInfoSessionMsg',
    () =>
      WeilaPBSessionWrapper.buildMediaInfoSessionMsgReq(
        SESSION_ID,
        17,
        USER_ID,
        false,
        fileInfo,
        true,
      ),
  ],
  [
    'session.locationInfoSessionMsg',
    () =>
      WeilaPBSessionWrapper.buildLocationInfoSessionMsgReq(
        SESSION_ID,
        17,
        USER_ID,
        false,
        locationShared,
      ),
  ],
  [
    'session.audioSessionMsg',
    () =>
      WeilaPBSessionWrapper.buildAudioSessionMsgReq(
        SESSION_ID,
        17,
        USER_ID,
        false,
        new Uint8Array(160),
      ),
  ],
  [
    'session.pttSessionMsg',
    () => WeilaPBSessionWrapper.buildPttSessionMsgReq(SESSION_ID, 17, USER_ID, false, pttData),
  ],
  [
    'session.serviceSessionMsg',
    () => WeilaPBSessionWrapper.buildServiceSessionMsgReq(SESSION_ID, 17, USER_ID, false, 'hi'),
  ],
  [
    'session.switchSessionMsg',
    () => WeilaPBSessionWrapper.buildSwitchSessionMsgReq(SESSION_ID, 17, USER_ID, false, 'hi'),
  ],
  [
    'session.withDrawMsg',
    () => WeilaPBSessionWrapper.buildWithDrawMsgReq(SESSION_ID, 17, USER_ID, false, 1),
  ],
  ['user.getUserInfo', () => WeilaPbUserWrapper.buildGetUserInfoReq('42')],
  ['user.changeUserInfo', () => WeilaPbUserWrapper.buildChangeUserInfoReq(userInfo)],
  ['user.getConfig', () => WeilaPbUserWrapper.buildGetConfigReq()],
  ['user.setConfig', () => WeilaPbUserWrapper.buildSetConfigReq(USER_ID, 'k', 'v', 0)],
]

function caseNameOf(method: string): string {
  const stripped = method.replace(/^build/, '').replace(/Req$/, '')

  return stripped.charAt(0).toLowerCase() + stripped.slice(1)
}

function inspectFrame(build: () => WLBuildMsgRet) {
  const ret = build()
  expect(ret.resultCode, 'resultCode').toBe(0)

  const frame = ret.reqData
  expect(frame, 'reqData').toBeDefined()

  const header = WeilaMsgHeader.parseFromBuffer(frame!)
  expect(header, 'header parses').toBeDefined()

  const message = WL.Service.ServiceMessage.decode(frame!.subarray(WeilaMsgHeader.msgHeaderLen))

  expect(header!.value.length).toBe(frame!.length)
  expect(String(message.serviceHead?.seq ?? '')).toBe(String(header!.value.seqNum))

  expect(message.serviceHead?.serviceId).toBeGreaterThan(0)
  expect(message.serviceHead?.commandType).toBe(WL.Service.CommandType.COMMAND_REQUEST)

  return {
    header: header!.value,
    serviceId: message.serviceHead?.serviceId,
    commandId: message.serviceHead?.commandId,
    frames: uint8Array2HexStr(frame!),
  }
}

describe('proto request builders produce valid routable frames', () => {
  it('emits the documented frame for every builder', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
    WeilaMsgHeader.globalSeqNum = 0

    try {
      const frames = Object.fromEntries(CASES.map(([name, build]) => [name, inspectFrame(build)]))

      expect(frames).toMatchSnapshot()
    } finally {
      vi.useRealTimers()
    }
  })

  it('covers every builder the wrappers expose', () => {
    const covered = new Set(CASES.map(([name]) => name.split('.')[1]))

    const known = new Set([
      ...Object.keys(WeilaPbFriendWrapper),
      ...Object.keys(WeilaPbBusinessWrapper),
      ...Object.keys(WeilaPBGroupWrapper),
      ...Object.keys(WeilaPbLocationWrapper),
      ...Object.keys(WeilaPBLoginWrapper),
      ...Object.keys(WeilaPBSessionWrapper),
      ...Object.keys(WeilaPbUserWrapper),
    ])

    const uncovered: string[] = []

    for (const method of known) {
      if (!covered.has(caseNameOf(method))) uncovered.push(method)
    }

    expect(uncovered).toEqual([])
  })
})
