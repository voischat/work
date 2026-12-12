import { For, createSignal, type JSX } from 'solid-js'
import { sameSession, type TuiStore } from './app-host'

interface RowMouseHandlers {
  onMouseDown: (event: unknown) => void
  onMouseOver: (event: unknown) => void
  onMouseOut: (event: unknown) => void
}

function preview(session: { lastMsgData?: { textData?: string; msgType: number } }): string {
  const text = session.lastMsgData?.textData

  return text !== undefined && text !== '' ? text : `[消息 ${session.lastMsgData?.msgType ?? '-'}]`
}

export function SessionList(props: { store: TuiStore }): JSX.Element {
  const [hovered, setHovered] = createSignal<string | undefined>(undefined)

  return (
    <box
      title="会话"
      style={{
        flexDirection: 'column',
        border: true,
        borderColor: 'gray',
        paddingLeft: 1,
        paddingRight: 1,
      }}
      width={30}
      height="100%"
    >
      <For each={props.store.sessions()}>
        {(session) => {
          const active = () => sameSession(session, props.store.activeSession())
          const rowKey = `${session.sessionId}_${session.sessionType}`
          const unread = session.unreadCount ?? 0
          const handlers: RowMouseHandlers = {
            onMouseDown: () => props.store.selectSession(session),
            onMouseOver: () => setHovered(rowKey),
            onMouseOut: () => setHovered(undefined),
          }
          const rowColor = () => (active() || hovered() === rowKey ? 'cyan' : 'white')

          return (
            <box style={{ flexDirection: 'row' }} width="100%" height={1} {...handlers}>
              <text content={active() ? '▸' : ' '} fg={rowColor()} {...handlers} />
              <text
                content={unread > 0 ? `●${unread}` : ' '}
                fg={unread > 0 ? 'yellow' : rowColor()}
                {...handlers}
              />
              <text
                content={` ${session.sessionName || session.sessionId}  ${preview(session)}`}
                fg={rowColor()}
                flexGrow={1}
                {...handlers}
              />
            </box>
          )
        }}
      </For>
    </box>
  )
}
