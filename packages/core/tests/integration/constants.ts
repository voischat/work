import { WL_ExtEventID } from '@vois/weila-sdk-runtime/main/external-data'
import { WL_IDbMsgDataType, WL_IDbMsgDataStatus } from '@vois/weila-sdk-runtime/database/db-data'

export const DATA_PREPARE_EVENT: number = WL_ExtEventID.WL_EXT_DATA_PREPARE_IND
export const MSG_SEND_EVENT: number = WL_ExtEventID.WL_EXT_MSG_SEND_IND
export const NEW_MESSAGE_EVENT: number = WL_ExtEventID.WL_EXT_NEW_MSG_RECV_IND
export const AUDIO_READY_EVENT: number = WL_ExtEventID.WL_EXT_MSG_AUDIO_READY_IND
export const PTT_PLAY_EVENT: number = WL_ExtEventID.WL_EXT_PTT_PLAY_IND

export const INDIVIDUAL_SESSION_TYPE = 17
export const SENT_STATUS = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_SENT
export const AUDIO_MESSAGE_TYPE: number = WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE
export const LOCATION_MESSAGE_TYPE: number = WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE
