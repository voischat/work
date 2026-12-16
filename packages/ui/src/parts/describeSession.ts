import type { WeilaUiTranslate } from '../i18n'
import type { WL_IDbSession } from '@vois/weila-sdk-core'
import {
  WL_IDbMsgDataType,
  WL_IDbSessionType,
  isGroupSessionType,
  isIndividualSessionType,
} from '@vois/weila-sdk-core'

export interface DescribeSessionInput {
  session: Pick<WL_IDbSession, 'sessionType' | 'lastMsgData'>
  t: WeilaUiTranslate
}

type SessionTypeLabelKey =
  | 'personal'
  | 'group'
  | 'service'
  | 'corpPersonal'
  | 'corpGroup'
  | 'corpTempGroup'

const typeLabelKeys: Partial<Record<number, SessionTypeLabelKey>> = {
  [WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE]: 'personal',
  [WL_IDbSessionType.SESSION_GROUP_TYPE]: 'group',
  [WL_IDbSessionType.SESSION_SERVICE_TYPE]: 'service',
  [WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE]: 'corpPersonal',
  [WL_IDbSessionType.SESSION_CORP_GROUP_TYPE]: 'corpGroup',
  [WL_IDbSessionType.SESSION_CORP_GROUP_TMP_TYPE]: 'corpTempGroup',
}

const servicePreviewTable = new Map<string, string>([
  ['qrcode', 'session.preview.qrcode'],
  ['session-member-change', 'session.preview.memberChange'],
  ['group-destroy', 'message.groupDestroyed'],
  ['alarm-power', 'session.preview.alarm'],
  ['alarm-geofence', 'session.preview.alarm'],
  ['alarm-sos', 'session.preview.alarm'],
])

export function describeSession({ session, t }: DescribeSessionInput): {
  typeName: string
  preview: string
  isIndividual: boolean
  isGroup: boolean
} {
  const isIndividual = isIndividualSessionType(session.sessionType)
  const isGroup = isGroupSessionType(session.sessionType)
  const labelKey = typeLabelKeys[session.sessionType]
  const typeName = labelKey ? t(`session.type.${labelKey}`) : ''

  let preview = typeName
  const msg = session.lastMsgData

  if (msg) {
    switch (msg.msgType) {
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE:
        preview = msg.textData || ''
        break
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE:
        preview = t('session.preview.voice')
        break
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE:
        preview = t('session.preview.image')
        break
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE:
        preview = t('session.preview.video')
        break
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE:
        preview = `${t('session.preview.file')} ${msg.fileInfo.fileName || ''}`.trim()
        break
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE:
        preview = t('session.preview.location')
        break
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE:
        preview = t('session.preview.ptt')
        break
      case WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE:
        preview = t(servicePreviewTable.get(msg.servicePayload.type) ?? 'session.preview.service')
        break
      default:
        preview = typeName
    }
  }

  return { typeName, preview, isIndividual, isGroup }
}
