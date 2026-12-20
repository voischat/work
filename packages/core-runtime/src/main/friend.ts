import { WL_CoreInterface } from './internal-data'
import { WL } from '../proto/weilapb'
import { WeilaPbFriendWrapper } from '../proto/pb-friend-wrapper'
import Long from 'long'
import { WeilaDB } from '../database/db'
import {
  WL_IDbFriend,
  WL_IDbFriendInfo,
  WL_IDbFriendStatus,
  WL_IDbNotification,
  WL_IDbNotificationType,
  WL_IDbSetting,
  WL_IDbSettingID,
  WL_IDbUserInfo,
} from '../database/db-data'
import { dbEnum } from '../database/db-enum'
import { createLogger } from '../log/logger'
import { isNumber } from './type-guards'
import {
  WL_AnswerStatus,
  WL_ExtEventID,
  WL_FriendAnswerInviteInfo,
  WL_FriendInviteInfo,
} from './external-data'

const log = createLogger('MOD:friend')

type FriendResponseRoute = (
  serviceHead: WL.Service.ServiceHead.$Properties,
  friendMessage: WL.Friend.IFriendMessage | null | undefined,
) => void

export function createFriendModule(coreInterface: WL_CoreInterface) {
  const responseRoutes = new Map<number, FriendResponseRoute>([
    [
      WL.Friend.FriendCommandId.FRIEND_COMMAND_GET_FRIENDINFO,
      (serviceHead, friendMessage) => {
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          friendMessage ? friendMessage.rspGetFriendInfo : null,
        )
      },
    ],
    [
      WL.Friend.FriendCommandId.FRIEND_COMMAND_GET_FRIEND_USERINFO,
      (serviceHead, friendMessage) => {
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          friendMessage ? friendMessage.rspGetFriendUserInfo : null,
        )
      },
    ],
    [
      WL.Friend.FriendCommandId.FRIEND_COMMAND_ANSWER_FRIEND_INVITE,
      (serviceHead) => {
        coreInterface.rspPbMsg(serviceHead.seq ?? 0, serviceHead.resultCode ?? 0, true)
      },
    ],
    [
      WL.Friend.FriendCommandId.FRIEND_COMMAND_DELETE_FRIEND,
      (serviceHead) => {
        coreInterface.rspPbMsg(serviceHead.seq ?? 0, serviceHead.resultCode ?? 0, true)
      },
    ],
    [
      WL.Friend.FriendCommandId.FRIEND_COMMAND_FRIEND_INVITE,
      (serviceHead) => {
        coreInterface.rspPbMsg(serviceHead.seq ?? 0, serviceHead.resultCode ?? 0, true)
      },
    ],
    [
      WL.Friend.FriendCommandId.FRIEND_COMMAND_GET_ONLINE_FRIEND,
      (serviceHead, friendMessage) => {
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          friendMessage ? friendMessage.rspGetOnlineFriend : null,
        )
      },
    ],
  ])

  coreInterface.registerPbMsgHandler(WL.Service.ServiceID.SERVICE_FRIEND, onPbMsgHandler)

  function onPbMsgHandler(data: WL.Service.IServiceMessage): void {
    const serverMessage: WL.Service.IServiceMessage = data
    const serviceHead = serverMessage.serviceHead

    if (!serviceHead) return

    if (serviceHead.commandType === WL.Service.CommandType.COMMAND_RESPONSE) {
      const commandId = serviceHead.commandId

      if (commandId !== undefined && commandId !== null) {
        const route = responseRoutes.get(commandId)

        if (route) route(serviceHead, serverMessage.friendMessage)
      }
    } else if (serviceHead.commandType === WL.Service.CommandType.COMMAND_NOTIFY) {
      log.info('好友的通知信息', serverMessage)
      const friendMessage = serverMessage.friendMessage

      if (!friendMessage) return

      if (serviceHead.commandId === WL.Friend.FriendCommandId.FRIEND_COMMAND_DELETE_FRIEND) {
        const ntfDeleteFriend = friendMessage.ntfDeleteFriend

        if (!ntfDeleteFriend) return

        const userId = ntfDeleteFriend.userId ?? 0
        WeilaDB.getInstance()
          .delFriendInfos([userId])
          .then(() => {
            coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_FRIEND_DELETED_IND, userId)
          })
          .catch((reason) => {
            log.error('删除好友:%d失败', userId, reason)
          })
      } else if (
        serviceHead.commandId === WL.Friend.FriendCommandId.FRIEND_COMMAND_CHANGE_FRIENDINFO
      ) {
        const ntfChangeFriendInfo = friendMessage.ntfChangeFriendInfo

        if (!ntfChangeFriendInfo) return

        const changeFriendInfo = ntfChangeFriendInfo.friendInfo

        if (!changeFriendInfo) return

        const rspFriendInfo = changeFriendInfo
        WeilaDB.getInstance()
          .getFriendInfo(changeFriendInfo.userId ?? 0)
          .then(async (value) => {
            const friendInfo: WL_IDbFriendInfo = value!

            if (rspFriendInfo.tts !== undefined) {
              friendInfo.tts = rspFriendInfo.tts === 1
            }

            if (rspFriendInfo.desc !== undefined) {
              friendInfo.desc = rspFriendInfo.desc ?? ''
            }

            if (rspFriendInfo.status !== undefined) {
              friendInfo.status = dbEnum<WL_IDbFriendStatus>(rspFriendInfo.status)
            }

            if (rspFriendInfo.label !== undefined) {
              friendInfo.label = rspFriendInfo.label ?? ''
            }

            if (rspFriendInfo.locationShare !== undefined) {
              friendInfo.locationShared = rspFriendInfo.locationShare === 1
            }

            if (rspFriendInfo.shieldStatus !== undefined) {
              friendInfo.blockedStatus = rspFriendInfo.shieldStatus === 1
            }

            if (rspFriendInfo.extension !== undefined) {
              friendInfo.extension = rspFriendInfo.extension ?? ''
            }

            if (rspFriendInfo.remark !== undefined) {
              friendInfo.remark = rspFriendInfo.remark ?? ''
            }

            await WeilaDB.getInstance().putFriendInfo(friendInfo)
            log.info('变更好友成功')

            coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_FRIEND_MODIFIED_IND, friendInfo)
          })
          .catch((reason) => {
            log.error('好友信息变更失败', reason)
          })
      } else if (serviceHead.commandId === WL.Friend.FriendCommandId.FRIEND_COMMAND_FRIEND_INVITE) {
        void (async () => {
          const ntfFriendInvite = friendMessage.ntfFriendInvite

          if (!ntfFriendInvite) return

          const inviteeUserInfo = ntfFriendInvite.userInfo

          if (!inviteeUserInfo) return

          const inviteInfo = ntfFriendInvite.inviteInfo!
          const userInfos = WeilaDB.getInstance().convertFromUserRaw([inviteeUserInfo])
          await WeilaDB.getInstance().putUserInfo(userInfos[0])

          const inviteNotifyData: WL_FriendInviteInfo = {
            inviterUserInfo: await WeilaDB.getInstance().getUser(userInfos[0].userId),
            inviteDetail: inviteInfo.detail ?? '',
            status: WL_AnswerStatus.ANSWER_NORMAL,
            createdTime: Long.fromValue(inviteInfo.created!).toNumber(),
          }

          const notificationData: Omit<WL_IDbNotification, 'id'> = {
            notificationType: WL_IDbNotificationType.FRIEND_INVITE_NOTIFICATION,
            data: inviteNotifyData,
            createTime: new Date().getTime(),
          }

          const notification: WL_IDbNotification = {
            ...notificationData,
            id: await WeilaDB.getInstance().putNotification(notificationData),
          }

          coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_NEW_NOTIFICATION_IND, notification)
        })()
      } else if (
        serviceHead.commandId === WL.Friend.FriendCommandId.FRIEND_COMMAND_ANSWER_FRIEND_INVITE
      ) {
        void (async () => {
          const ntfFriendAnswerInvite = friendMessage.ntfAnswerFriendInvite

          if (!ntfFriendAnswerInvite) return

          const friendAnswerInfo: WL_FriendAnswerInviteInfo = {
            status: dbEnum<WL_AnswerStatus>(ntfFriendAnswerInvite.status),
            inviteeUserInfo: await WeilaDB.getInstance().getUser(
              ntfFriendAnswerInvite.inviteeId ?? 0,
            ),
          }

          const notificationData: Omit<WL_IDbNotification, 'id'> = {
            notificationType: WL_IDbNotificationType.FRIEND_ANSWER_NOTIFICATION,
            data: friendAnswerInfo,
            createTime: new Date().getTime(),
          }

          const notification: WL_IDbNotification = {
            ...notificationData,
            id: await WeilaDB.getInstance().putNotification(notificationData),
          }

          coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_NEW_NOTIFICATION_IND, notification)
        })()
      } else if (serviceHead.commandId === WL.Friend.FriendCommandId.FRIEND_COMMAND_NEW_FRIEND) {
        const ntfNewFriend = friendMessage.ntfNewFriend

        if (!ntfNewFriend) return

        const newFriendInfo = ntfNewFriend.friendInfo

        if (!newFriendInfo) return

        const friendInfo: WL_IDbFriendInfo = {
          userId: newFriendInfo.userId ?? 0,
          tts: newFriendInfo.tts === 1,
          status: dbEnum<WL_IDbFriendStatus>(newFriendInfo.status),
          desc: newFriendInfo.desc ?? '',
          label: newFriendInfo.label ?? '',
          blockedStatus: newFriendInfo.shieldStatus === 1,
          locationShared: newFriendInfo.locationShare === 1,
          remark: newFriendInfo.remark ?? '',
        }

        ;(async () => {
          await WeilaDB.getInstance().putFriendInfo(friendInfo)
          const newFriendUserInfo = ntfNewFriend.userInfo

          if (!newFriendUserInfo) return

          const userInfos = WeilaDB.getInstance().convertFromUserRaw([newFriendUserInfo])

          if (userInfos.length) {
            await WeilaDB.getInstance().putUserInfo(userInfos[0])
          }

          const friend = await WeilaDB.getInstance().getFriend(friendInfo.userId)
          coreInterface.sendExtEvent(WL_ExtEventID.WL_EXT_FRIEND_NEW_IND, friend)
        })().catch((reason) => {
          log.error('保存好友信息出错:', reason)
        })
      }
    }
  }

  async function initFriends(): Promise<boolean> {
    const dbInstance: WeilaDB = WeilaDB.getInstance()
    let result = false

    let friendSetting: WL_IDbSetting | undefined = await dbInstance.getSettingItem(
      WL_IDbSettingID.SETTING_FRIEND_LATEST_UPDATE,
    )

    let lastUpdateTime = 0

    if (friendSetting) {
      lastUpdateTime = isNumber(friendSetting.data) ? friendSetting.data : 0
    } else {
      friendSetting = { id: WL_IDbSettingID.SETTING_FRIEND_LATEST_UPDATE, data: null }
    }

    const buildResult = WeilaPbFriendWrapper.buildGetFriendInfoReq(Long.fromValue(lastUpdateTime))
    log.info('最近更新时间:', lastUpdateTime)

    if (buildResult.resultCode === 0) {
      const rspGetFriendInfo: WL.Friend.IRspGetFriendInfo = await coreInterface.sendPbMsg(
        buildResult,
        30000,
      )

      const friendRaws = rspGetFriendInfo.friendInfos ?? []

      const deleteFriendIdList = friendRaws
        .filter((value) => {
          return value.status === WL_IDbFriendStatus.FRIEND_DELETED_STATUS
        })
        .map((value) => {
          return value.userId ?? 0
        })

      const normalFriendList = friendRaws.filter((value) => {
        return value.status === WL_IDbFriendStatus.FRIEND_NORMAL_STATUS
      })

      const friendUserIdList = normalFriendList.map((value) => {
        return value.userId
      })

      log.info('获取的好友用户id', friendUserIdList)

      if (deleteFriendIdList.length) {
        await WeilaDB.getInstance().delFriendInfos(deleteFriendIdList)
      }

      if (normalFriendList.length) {
        const friendInfos: WL_IDbFriendInfo[] = dbInstance.convertFromFriendRaw(normalFriendList)
        log.info('转换后的好友信息:', friendInfos)
        result = await dbInstance.putFriendInfos(friendInfos)
        log.info('保存好友结果:', result)
        const userInfos = dbInstance.convertFromUserRaw(rspGetFriendInfo.userInfos ?? [])
        await dbInstance.putUserInfos(userInfos)
      }

      friendSetting.data = Math.floor(Date.now() / 1000)
      log.info('下一次更新时间:', friendSetting.data)
      await dbInstance.putSettingItem(friendSetting)

      return true
    }

    return Promise.reject(new Error('获取好友信息出错:' + buildResult.resultCode))
  }

  async function getFriendUserInfos(userIds: number[]): Promise<boolean> {
    const buildResult = WeilaPbFriendWrapper.buildGetFriendUserInfoReq(userIds)

    if (buildResult.resultCode === 0) {
      const rspGetFriendUser: WL.Friend.IRspGetFriendUserInfo =
        await coreInterface.sendPbMsg(buildResult)

      const userInfoRaws = WeilaDB.getInstance().convertFromUserRaw(
        rspGetFriendUser.userInfos ?? [],
      )

      return WeilaDB.getInstance().putUserInfos(userInfoRaws)
    }

    return Promise.reject(new Error('创建信息出错:' + buildResult.resultCode))
  }

  async function answerFriendInvite(
    inviterUserId: number,
    answerStatus: number,
    info: string,
  ): Promise<boolean> {
    const buildMsgRet = WeilaPbFriendWrapper.buildAnswerFriendInviteReq(
      inviterUserId,
      answerStatus,
      info,
    )

    if (buildMsgRet.resultCode === 0) {
      return coreInterface.sendPbMsg(buildMsgRet)
    }

    return Promise.reject(new Error('创建信息出错:' + buildMsgRet.resultCode))
  }

  async function deleteFriends(userIds: number[], subUserId?: number): Promise<boolean> {
    const deleteUserIds: number[] = []
    const sendPromises: Promise<unknown>[] = []

    for (const userId of userIds) {
      const buildMsgRet = WeilaPbFriendWrapper.buildDeleteFriendReq(userId, subUserId)

      if (buildMsgRet.resultCode === 0) {
        deleteUserIds.push(userId)
        sendPromises.push(coreInterface.sendPbMsg(buildMsgRet))
      }
    }

    await Promise.all(sendPromises)

    if (subUserId === undefined) {
      await WeilaDB.getInstance().delFriendInfos(deleteUserIds)
    }

    return true
  }

  async function getOnlineFriends(): Promise<WL_IDbFriend[]> {
    const buildMsgRet = WeilaPbFriendWrapper.buildGetOnlineFriendsReq()

    if (buildMsgRet.resultCode === 0) {
      const rspGetOnlineFriend: WL.Friend.RspGetOnlineFriend =
        await coreInterface.sendPbMsg(buildMsgRet)

      return WeilaDB.getInstance().getFriends(rspGetOnlineFriend.userIds)
    }

    return Promise.reject(new Error('创建获取在线好友信息出错:' + buildMsgRet.resultCode))
  }

  async function inviteFriend(inviteeId: number, detail: string, remark: string): Promise<boolean> {
    const buildMsgRet = WeilaPbFriendWrapper.buildFriendInviteReq(inviteeId, detail, remark)

    if (buildMsgRet.resultCode === 0) {
      await coreInterface.sendPbMsg(buildMsgRet)

      return true
    }

    return Promise.reject(new Error('创建邀请好友信息出错:' + buildMsgRet.resultCode))
  }

  async function inviteFriendsForDevice(
    inviteeIds: number[],
    subUserId: number,
    detail: string,
  ): Promise<boolean> {
    const sendPromises: Promise<unknown>[] = []

    for (let inviteeId of inviteeIds) {
      const buildMsgRet = WeilaPbFriendWrapper.buildFriendInviteReq(
        inviteeId,
        detail,
        undefined,
        subUserId,
      )

      if (buildMsgRet.resultCode === 0) {
        sendPromises.push(coreInterface.sendPbMsg(buildMsgRet))
      }
    }

    await Promise.all(sendPromises)

    return true
  }

  async function getDeviceSubFriends(subUserId: number): Promise<WL_IDbFriend[]> {
    const buildMsgRet = WeilaPbFriendWrapper.buildGetSubFriendInfoReq(subUserId)

    if (buildMsgRet.resultCode === 0) {
      const friends: WL_IDbFriend[] = []
      const rsp: WL.Friend.IRspGetFriendInfo = await coreInterface.sendPbMsg(buildMsgRet)
      log.info('getDeviceSubFriends', rsp)

      if (rsp.friendInfos) {
        const friendInfos: WL_IDbFriendInfo[] = WeilaDB.getInstance().convertFromFriendRaw(
          rsp.friendInfos,
        )

        const userInfos: WL_IDbUserInfo[] = WeilaDB.getInstance().convertFromUserRaw(
          rsp.userInfos ?? [],
        )

        const userIds = userInfos.map((value) => {
          return value.userId
        })

        for (let friendInfo of friendInfos) {
          const friend: WL_IDbFriend = { friendInfo, userInfo: null }
          const index = userIds.indexOf(friendInfo.userId)

          if (index !== -1) {
            friend.userInfo = userInfos[index]
          }

          friends.push(friend)
        }

        return friends.filter((value) => {
          return value.friendInfo.status === WL_IDbFriendStatus.FRIEND_NORMAL_STATUS
        })
      }
    }

    return Promise.reject(new Error('创建获取设备好友信息出错:' + buildMsgRet.resultCode))
  }

  return {
    onPbMsgHandler,
    initFriends,
    getFriendUserInfos,
    answerFriendInvite,
    deleteFriends,
    getOnlineFriends,
    inviteFriend,
    inviteFriendsForDevice,
    getDeviceSubFriends,
  }
}
