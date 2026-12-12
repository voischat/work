import {
  WL_IDbMsgDataType,
  type WL_IDbFileData,
  type WL_IDbMsgData,
  type WL_IDbServicePayload,
} from '@vois/weila-sdk-node'
import { createSignal, type JSX } from 'solid-js'
import { audioDuration, formatFileSize, imageSourceUrl } from './format'
import { THEME } from '../theme'

export interface MessageFrame {
  mine: boolean
  sender: string
  time: string
}

interface MessageViewProps {
  msg: WL_IDbMsgData
  frame: MessageFrame
}

export type MessageView = (props: MessageViewProps) => JSX.Element

const IMAGE_CELLS = { width: 28, height: 12 }

function BodyLine(props: { frame: MessageFrame; body: string }): JSX.Element {
  return (
    <box style={{ flexDirection: 'row' }} width="100%">
      <text content={`${props.frame.time} ${props.frame.sender}  `} fg={THEME.dim} />
      <text content={props.body} fg={props.frame.mine ? THEME.fg : THEME.bright} />
    </box>
  )
}

function SystemLine(props: { body: string | undefined }): JSX.Element {
  return <text content={`· ${props.body ?? '[系统消息]'}`} fg={THEME.dim} />
}

function joinedParts(parts: Array<string | undefined>): string {
  return parts.filter((part) => part !== undefined && part !== '').join(' ')
}

function fileInfo(msg: WL_IDbMsgData): WL_IDbFileData | undefined {
  return 'fileInfo' in msg ? msg.fileInfo : undefined
}

function mediaLine(props: MessageViewProps, body: string): JSX.Element {
  return <BodyLine frame={props.frame} body={body} />
}

function TextView({ msg, frame }: MessageViewProps): JSX.Element {
  return msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE ? (
    <BodyLine frame={frame} body={msg.textData} />
  ) : null
}

function AudioView(props: MessageViewProps): JSX.Element {
  const { msg } = props

  return mediaLine(
    props,
    msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE
      ? `[语音] ${audioDuration(msg.audioData.frameCount)}`
      : '[语音]',
  )
}

function PttView(props: MessageViewProps): JSX.Element {
  const { msg } = props

  return mediaLine(
    props,
    msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE
      ? `[对讲] ${audioDuration(msg.pttData.frameCount)}`
      : '[对讲]',
  )
}

function FileView(props: MessageViewProps): JSX.Element {
  const info = fileInfo(props.msg)
  const name = info?.fileName ?? '未命名'

  return mediaLine(props, info ? `[文件] ${name} (${formatFileSize(info.fileSize)})` : '[文件]')
}

function ImageView(props: MessageViewProps): JSX.Element {
  const [failed, setFailed] = createSignal(false)
  const info = fileInfo(props.msg)
  const source = () => (info ? imageSourceUrl(info.fileThumbnail, info.fileUrl) : undefined)
  const fallbackBody = joinedParts(['[图片]', info?.fileName])

  return failed() || source() === undefined ? (
    mediaLine(props, fallbackBody)
  ) : (
    <image
      source={source()}
      width={IMAGE_CELLS.width}
      height={IMAGE_CELLS.height}
      fit="fit"
      protocol="auto"
      onError={() => setFailed(true)}
    />
  )
}

function VideoView(props: MessageViewProps): JSX.Element {
  const [failed, setFailed] = createSignal(false)
  const info = fileInfo(props.msg)
  const thumbnail = () => (info ? imageSourceUrl(info.fileThumbnail, undefined) : undefined)

  return (
    <box style={{ flexDirection: 'column' }}>
      {failed() || thumbnail() === undefined ? null : (
        <image
          source={thumbnail()}
          width={IMAGE_CELLS.width}
          height={IMAGE_CELLS.height}
          fit="fit"
          protocol="auto"
          onError={() => setFailed(true)}
        />
      )}
      {mediaLine(props, joinedParts(['[视频]', info?.fileName]))}
    </box>
  )
}

function locationBody(location: {
  title?: string
  name?: string
  address?: string
  latitude: number
  longitude: number
}): string {
  const place = joinedParts([location.title ?? location.name, location.address])

  return place !== '' ? place : `${location.latitude}, ${location.longitude}`
}

function LocationView(props: MessageViewProps): JSX.Element {
  const { msg } = props

  return mediaLine(
    props,
    msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE
      ? `[位置] ${locationBody(msg.location)}`
      : '[位置]',
  )
}

function geofenceTransition(transitionType: number | undefined): string | undefined {
  if (transitionType === 1) return '进入围栏'
  if (transitionType === 2) return '离开围栏'
  if (transitionType === 3) return '在围栏内驻留'
  return undefined
}

function serviceBody(payload: WL_IDbServicePayload): string {
  switch (payload.type) {
    case 'qrcode':
      return joinedParts(['二维码名片', payload.name, payload.desc])
    case 'session-member-change': {
      const names = payload.members.map((member) => member.nick || String(member.userId)).join('、')

      return payload.action === 'join' ? `${names} 加入了会话` : `${names} 离开了会话`
    }
    case 'group-destroy':
      return '群聊已解散'
    case 'alarm-power':
      return joinedParts(['设备电量告警', payload.userNick, payload.info])
    case 'alarm-geofence':
      return joinedParts([
        '设备电子围栏告警',
        geofenceTransition(payload.transitionType),
        payload.address,
      ])
    case 'alarm-sos':
      return joinedParts(['设备 SOS 告警', payload.address, payload.info])
    default:
      return payload.raw
  }
}

function ServiceView(props: MessageViewProps): JSX.Element {
  const { msg } = props

  return (
    <SystemLine
      body={
        msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE
          ? serviceBody(msg.servicePayload)
          : ''
      }
    />
  )
}

function SwitchView(props: MessageViewProps): JSX.Element {
  const { msg } = props
  const passthrough =
    msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_SWITCH_TYPE && msg.switchData
      ? msg.switchData
      : '[透传消息]'

  return <SystemLine body={passthrough} />
}

function CommandView(props: MessageViewProps): JSX.Element {
  const { msg } = props

  return (
    <SystemLine
      body={msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_COMMAND_TYPE ? msg.command : ''}
    />
  )
}

function WithdrawView({ frame }: MessageViewProps): JSX.Element {
  return <SystemLine body={frame.mine ? '你撤回了一条消息' : '对方撤回了一条消息'} />
}

function UnknownView(): JSX.Element {
  return <SystemLine body="[不支持的消息类型]" />
}

export const MESSAGE_RENDERERS: Record<WL_IDbMsgDataType, MessageView> = {
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE]: TextView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE]: AudioView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE]: ImageView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE]: VideoView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE]: FileView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE]: LocationView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_COMMAND_TYPE]: CommandView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE]: PttView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_SERVICE_TYPE]: ServiceView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_SWITCH_TYPE]: SwitchView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_WITHDRAW_TYPE]: WithdrawView,
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_UNKNOWN_TYPE]: UnknownView,
}
