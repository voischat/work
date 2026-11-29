import { default_user_logo, WL_CoreInterface } from 'main/internal-data'
import { WL } from 'proto/weilapb'
import { WeilaPbUserWrapper } from 'proto/pb-user-wrapper'
import Long from 'long'
import { createLogger } from 'log/logger'
import TinyPinyin from 'tiny-pinyin'
import { WL_IDbUserInfo } from 'db/db-data'

const log = createLogger('MOD:user')

type UserResponseRoute = (
  serviceHead: WL.Service.ServiceHead.$Properties,
  userMessage: WL.User.IUserMessage | null | undefined,
) => void

export function createUserModule(coreInterface: WL_CoreInterface) {
  const responseRoutes = new Map<number, UserResponseRoute>([
    [
      WL.User.UserCommandId.USER_COMMAND_GET_USERINFO,
      (serviceHead, userMessage) => {
        log.info('搜索用户信息结果')
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          userMessage ? userMessage.rspGetUserInfo : null,
        )
      },
    ],
    [
      WL.User.UserCommandId.USER_COMMAND_SET_CONFIG,
      (serviceHead, userMessage) => {
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          userMessage ? userMessage.rspSetConfig : null,
        )
      },
    ],
  ])

  coreInterface.registerPbMsgHandler(WL.Service.ServiceID.SERVICE_USER, onPbMsgHandler)

  function onPbMsgHandler(data: WL.Service.IServiceMessage): void {
    const serverMessage: WL.Service.IServiceMessage = data
    const serviceHead = serverMessage.serviceHead

    if (!serviceHead) return

    if (serviceHead.commandType === WL.Service.CommandType.COMMAND_RESPONSE) {
      const commandId = serviceHead.commandId

      if (commandId !== undefined && commandId !== null) {
        const route = responseRoutes.get(commandId)

        if (route) route(serviceHead, serverMessage.userMessage)
      }
    }
  }

  async function searchUserByNumber(key: string): Promise<WL_IDbUserInfo[]> {
    const buildRet = WeilaPbUserWrapper.buildGetUserInfoReq(key)

    if (buildRet.resultCode === 0) {
      const rspGetUserInfo: WL.User.IRspGetUserInfo = await coreInterface.sendPbMsg(buildRet)

      const dbUserList: WL_IDbUserInfo[] = []

      if (rspGetUserInfo.userInfoList) {
        rspGetUserInfo.userInfoList.forEach((value) => {
          const dbUserInfo: WL_IDbUserInfo = {
            nick: value.nick ?? '',
            avatar: value.avatar ? value.avatar : default_user_logo,
            countryCode: value.countryCode ?? '',
            created: Long.fromValue(value.created ?? 0).toNumber(),
            email: value.email ?? '',
            sex: value.sex ?? 0,
            phone: value.phone ?? '',
            userId: value.userId ?? 0,
            status: value.status ?? 0,
            userType: value.type ?? 0,
            weilaNum: value.number ?? '',
            signature: value.signature ?? '',
            pinyinName: TinyPinyin.convertToPinyin(value.nick ?? ''),
          }

          dbUserList.push(dbUserInfo)
        })
      }

      return dbUserList
    }

    return Promise.reject('创造消息失败:' + buildRet.resultCode)
  }

  return {
    onPbMsgHandler,
    searchUserByNumber,
  }
}

export type UserModule = ReturnType<typeof createUserModule>
