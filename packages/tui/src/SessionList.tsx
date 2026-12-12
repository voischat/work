import { For, type JSX } from 'solid-js'
import { sameSession, type TuiStore } from './app-host'

function preview(session: { lastMsgData?: { textData?: string; msgType: number } }): string {
  const text = session.lastMsgData?.textData

  return text !== undefined && text !== '' ? text : `[消息 ${session.lastMsgData?.msgType ?? '-'}]`
}

export function SessionList(props: { store: TuiStore }): JSX.Element {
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

          return (
            <text
              content={`${active() ? '▸' : ' '}${session.unreadCount ? '●' : ' '} ${session.sessionName || session.sessionId}  ${preview(session)}`}
              width="100%"
              height={1}
              fg={active() ? 'cyan' : 'white'}
            />
          )
        }}
      </For>
    </box>
  )
}
