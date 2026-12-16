import type { WeilaUiTranslate } from '../i18n'
import type { WL_IDbSession } from '@vois/weila-sdk-core'
import {
  WL_IDbMsgDataType,
  WL_IDbSessionType,
  isGroupSessionType,
  isIndividualSessionType,
} from '@vois/weila-sdk-core'

export interface DescribeSessionInput {
  session: Pick<WL_IDbSession, 'sessionId' | 'sessionType' | 'sessionName' | 'lastMsgData'>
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

const servicePreviewTable: Record<string, string> = {
  qrcode: 'session.preview.qrcode',
  'session-member-change': 'session.preview.memberChange',
  'group-destroy': 'message.groupDestroyed',
  'alarm-power': 'session.preview.alarm',
  'alarm-geofence': 'session.preview.alarm',
  'alarm-sos': 'session.preview.alarm',
}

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

  const msg = session.lastMsgData
  if (!msg) return { typeName, preview: typeName, isIndividual, isGroup }

  switch (msg.msgType) {
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE:
      return { typeName, preview: msg.textData || '', isIndividual, isGroup }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE:
      return { typeName, preview: t('session.preview.voice'), isIndividual, isGroup }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE:
      return { typeName, preview: t('session.preview.image'), isIndividual, isGroup }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE:
      return { typeName, preview: t('session.preview.video'), isIndividual, isGroup }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE:
      return {
        typeName,
        preview: `${t('session.preview.file')} ${msg.fileInfo.fileName || ''}`.trim(),
        isIndividual,
        isGroup,
      }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE:
      return { typeName, preview: t('session.preview.location'), isIndividual, isGroup }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE:
      return { typeName, preview: t('session.preview.ptt'), isIndividual, isGroup }
    case WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE: {
      const payloadType = msg.servicePayload.type
      const serviceKey = Object.prototype.hasOwnProperty.call(servicePreviewTable, payloadType)
        ? servicePreviewTable[payloadType]
        : undefined
      return {
        typeName,
        preview: serviceKey ? t(serviceKey) : t('session.preview.service'),
        isIndividual,
        isGroup,
      }
    }
    default:
      return { typeName, preview: typeName, isIndividual, isGroup }
  }
}
