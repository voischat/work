import { createLogger } from 'log/logger'
import { WL_CoreInterface } from 'main/internal-data'
import { WL } from 'proto/weilapb'
import { WL_IDbLocationInfo } from 'db/db-data'
import { WeilaPbLocationWrapper } from 'proto/pb-location-wrapper'
import { WLBuildMsgRet, WLSessionInfo } from 'proto/pb-wrapper-data'
import Long from 'long'

const log = createLogger('MOD:location')

type LocationResponseRoute = (
  serviceHead: WL.Service.ServiceHead.$Properties,
  locationMessage: WL.Location.ILocationMessage | null | undefined,
) => void

export function createLocationModule(coreInterface: WL_CoreInterface) {
  const responseRoutes = new Map<number, LocationResponseRoute>([
    [
      WL.Location.LocationCommandId.LOCATION_COMMAND_GET_LOCATION,
      (serviceHead, locationMessage) => {
        log.info('获取的消息结果', locationMessage)
        coreInterface.rspPbMsg(
          serviceHead.seq ?? 0,
          serviceHead.resultCode ?? 0,
          locationMessage ? locationMessage.rspGetLocation : null,
        )
      },
    ],
  ])

  coreInterface.registerPbMsgHandler(WL.Service.ServiceID.SERVICE_LOCATION, onPbMsgHandler)

  function onPbMsgHandler(data: WL.Service.IServiceMessage): void {
    const serverMessage: WL.Service.IServiceMessage = data
    const serviceHead = serverMessage.serviceHead

    if (!serviceHead) return

    if (serviceHead.commandType === WL.Service.CommandType.COMMAND_RESPONSE) {
      const commandId = serviceHead.commandId

      if (commandId !== undefined && commandId !== null) {
        const route = responseRoutes.get(commandId)

        if (route) route(serviceHead, serverMessage.locationMessage)
      }
    }
  }

  async function getLocation(
    sessionId: string,
    sessionType: number,
  ): Promise<WL_IDbLocationInfo[]> {
    const sessionInfo: WLSessionInfo = {
      sessionId: Long.fromValue(sessionId),
      sessionType,
    }

    const getLocationReq: WLBuildMsgRet = WeilaPbLocationWrapper.buildGetLocationReq(
      sessionInfo,
      [],
    )

    if (getLocationReq.resultCode === 0) {
      const rspLocation: WL.Location.IRspGetLocation = await coreInterface.sendPbMsg(getLocationReq)

      const locationInfos: WL_IDbLocationInfo[] = []

      for (const info of rspLocation.locationInfos ?? []) {
        const locationParam = info.locationParam

        const locationInfo: WL_IDbLocationInfo = {
          userId: info.userId ?? 0,
          clientType: info.clientType ?? 0,
          locationType: info.locationType ?? 0,
          altitude: locationParam?.altitude ?? 0,
          longitude: locationParam?.longitude ?? 0,
          latitude: locationParam?.latitude ?? 0,
          radius: locationParam?.radius ?? 0,
          speed: locationParam?.speed ?? 0,
          direction: locationParam?.direction ?? 0,
          timestamp: Long.fromValue(locationParam?.timestamp ?? 0).toNumber(),
        }

        locationInfos.push(locationInfo)
      }

      return locationInfos
    }

    return Promise.reject('创建消息失败:' + getLocationReq.resultCode)
  }

  return {
    onPbMsgHandler,
    getLocation,
  }
}

export type LocationModule = ReturnType<typeof createLocationModule>
