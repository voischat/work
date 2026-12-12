import type { ScrollBoxRenderable } from '@opentui/core'
import type { WL_IDbMsgData } from '@vois/weila-sdk-node'
import { For, Show, type JSX } from 'solid-js'
import type { TuiStore } from './app-host'
import { MESSAGE_RENDERERS, type MessageFrame } from './messages/registry'
import type { MessageScroller } from './keys'

function timeLabel(created: number): string {
  const date = new Date(created * 1000)

  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`
}

export function Messages(props: { store: TuiStore; scroller: MessageScroller }): JSX.Element {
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
        <scrollbox
          ref={(box: ScrollBoxRenderable) => {
            props.scroller.current = box
          }}
          flexGrow={1}
          stickyScroll
          stickyStart="bottom"
        >
          <For each={props.store.messages()}>
            {(msg: WL_IDbMsgData) => {
              const mine = msg.senderId === props.store.auth().user?.userId
              const frame: MessageFrame = {
                mine,
                sender: mine
                  ? '我'
                  : (props.store.senderNames()[msg.senderId] ?? String(msg.senderId)),
                time: timeLabel(msg.created),
              }

              return MESSAGE_RENDERERS[msg.msgType]({ msg, frame })
            }}
          </For>
        </scrollbox>
      </Show>
    </box>
  )
}
