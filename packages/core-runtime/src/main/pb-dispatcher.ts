import { createLogger } from '../log/logger'
import { getPbResultCodeMessage } from './utils'
import { dbEnum } from '../database/db-enum'
import { WL } from '../proto/weilapb'
import type { WLBuildMsgRet } from '../proto/pb-wrapper-data'
import type { WL_PbMsgResponse } from './internal-data'

const log = createLogger('CORE')

interface WL_WaitingRspPbMsgInfo<Response extends WL_PbMsgResponse = WL_PbMsgResponse> {
  resolve(value: Response): void
  reject(reason: Error): void
  timerId: ReturnType<typeof setTimeout> | undefined
}

export default class WeilaPbDispatcher {
  private readonly waitingRspMap = new Map<number, WL_WaitingRspPbMsgInfo>()

  constructor(private readonly sendNetworkData: (reqData: WLBuildMsgRet['reqData']) => void) {}

  sendPbMsg<T extends WL_PbMsgResponse = WL_PbMsgResponse>(
    buildPbMsg: WLBuildMsgRet,
    timeout?: number,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const weilaMsgHeader = buildPbMsg.weilaMsgHeader

      if (!weilaMsgHeader) {
        reject(new Error('构建PB消息失败'))

        return
      }

      const seqNum = weilaMsgHeader.seqNum

      const waitingItem: WL_WaitingRspPbMsgInfo<T> = {
        resolve,
        reject,
        timerId: undefined,
      }

      waitingItem.timerId = setTimeout(
        () => {
          if (this.waitingRspMap.get(seqNum) !== waitingItem) return

          this.waitingRspMap.delete(seqNum)
          log.info('PB请求超时，seqNum=%d', seqNum)
          waitingItem.reject(new Error('消息超时'))
        },
        timeout ? timeout : 6000,
      )

      this.waitingRspMap.set(seqNum, waitingItem)
      this.sendNetworkData(buildPbMsg.reqData)
    })
  }

  rspPbMsg(seq: number, resultCode: number, data: WL_PbMsgResponse): void {
    const waitingItem = this.waitingRspMap.get(seq)

    if (!waitingItem) return

    this.waitingRspMap.delete(seq)

    if (waitingItem.timerId !== undefined) clearTimeout(waitingItem.timerId)

    if (resultCode === 0) {
      waitingItem.resolve(data)

      return
    }

    let errorMessage = 'RET_CODE:' + resultCode + '-MESSAGE:'
    const msg = getPbResultCodeMessage(dbEnum<WL.Service.ResultCode>(resultCode))
    errorMessage += msg ? msg : '未知错误码'
    errorMessage += ':END'
    waitingItem.reject(new Error(errorMessage))
  }

  rejectAll(reason: string): void {
    const waitingList = [...this.waitingRspMap.values()]
    this.waitingRspMap.clear()

    for (const waitingRsp of waitingList) {
      if (waitingRsp.timerId !== undefined) clearTimeout(waitingRsp.timerId)

      waitingRsp.reject(new Error(reason))
    }
  }
}
