import { WL_IDbMsgDataType, type WL_IDbMsgData } from '@vois/weila-sdk-node'
import { For, Show, type JSX } from 'solid-js'
import type { TuiStore } from './app-host'

const TYPE_LABELS: Partial<Record<number, string>> = {
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE]: '[语音]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_IMAGE_TYPE]: '[图片]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_VIDEO_TYPE]: '[视频]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_FILE_TYPE]: '[文件]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_LOCATION_TYPE]: '[位置]',
  [WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE]: '[对讲]',
}

function timeLabel(created: number): string {
  const date = new Date(created * 1000)

  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

function bodyLabel(msg: WL_IDbMsgData): string {
  const text = 'textData' in msg ? msg.textData : undefined

  return text !== undefined && text !== ''
    ? text
    : (TYPE_LABELS[msg.msgType] ?? `[消息 ${msg.msgType}]`)
}

export function Messages(props: { store: TuiStore }): JSX.Element {
  return (
    <box
      title={props.store.activeSession()?.sessionName ?? '未选择会话'}
      style={{
        flexDirection: 'column',
        border: true,
        borderColor: 'gray',
        paddingLeft: 1,
        paddingRight: 1,
      }}
      flexGrow={1}
      height="100%"
    >
      <Show
        when={props.store.activeSession()}
        fallback={<text content="← 选择一个会话" fg="gray" />}
      >
        <scrollbox flexGrow={1} stickyScroll stickyStart="bottom">
          <For each={props.store.messages()}>
            {(msg) => {
              const mine = msg.senderId === props.store.auth().user?.userId
              const sender = mine
                ? '我'
                : (props.store.senderNames()[msg.senderId] ?? String(msg.senderId))

              return (
                <text
                  content={`${timeLabel(msg.created)} ${sender}: ${bodyLabel(msg)}`}
                  fg={mine ? 'cyan' : 'white'}
                />
              )
            }}
          </For>
        </scrollbox>
      </Show>
    </box>
  )
}
