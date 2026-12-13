import { For, createSignal, type JSX } from 'solid-js'
import { THEME } from './theme'
import { previewLabel } from './messages/format'
import { sameSession, type TuiStore } from './app-host'

interface RowMouseHandlers {
  onMouseDown: () => void
  onMouseOver: () => void
  onMouseOut: () => void
}

function preview(session: { lastMsgData?: { textData?: string; msgType: number } }): string {
  const text = session.lastMsgData?.textData

  return text !== undefined && text !== '' ? text : previewLabel(session.lastMsgData?.msgType)
}

export function SessionList(props: { store: TuiStore }): JSX.Element {
  const [hovered, setHovered] = createSignal<string | undefined>(undefined)

  return (
    <box style={{ flexDirection: 'column' }} width={28} height="100%">
      <text content="会话" fg={THEME.dim} attributes={1} />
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
          const marked = () => active() || hovered() === rowKey

          return (
            <box
              style={{
                flexDirection: 'row',
                backgroundColor: marked() ? THEME.selectBg : '#00000000',
              }}
              width="100%"
              height={1}
              {...handlers}
            >
              <text content={marked() ? '❯ ' : '  '} fg={THEME.accent} {...handlers} />
              <text content={unread > 0 ? `●${unread} ` : ''} fg={THEME.accent} {...handlers} />
              <text
                content={` ${session.sessionName || session.sessionId} `}
                fg={THEME.fg}
                {...handlers}
              />
              <text content={preview(session)} fg={THEME.dim} flexGrow={1} {...handlers} />
            </box>
          )
        }}
      </For>
    </box>
  )
}
