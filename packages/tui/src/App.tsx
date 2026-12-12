import { Show, createSignal, type JSX } from 'solid-js'
import { Login } from './Login'
import { Messages } from './Messages'
import { SessionList } from './SessionList'
import { StatusBar } from './StatusBar'
import type { TuiStore } from './app-host'

function Composer(props: { store: TuiStore }): JSX.Element {
  const [draft, setDraft] = createSignal('')

  return (
    <box style={{ flexDirection: 'row' }} height={1}>
      <text content={'> '} fg="cyan" />
      <input
        flexGrow={1}
        focused={props.store.focus() === 'composer'}
        placeholder="输入消息, Enter 发送"
        value={draft()}
        onInput={(value: string) => setDraft(value)}
        onSubmit={(value: string) => {
          props.store.sendMessage(value)
          setDraft('')
        }}
      />
    </box>
  )
}

export function App(props: { store: TuiStore }): JSX.Element {
  return (
    <box style={{ flexDirection: 'column' }} width="100%" height="100%">
      <Show
        when={props.store.auth().status === 'logged-in'}
        fallback={<Login store={props.store} />}
      >
        <box style={{ flexDirection: 'row' }} flexGrow={1}>
          <SessionList store={props.store} />
          <Messages store={props.store} />
        </box>
        <Composer store={props.store} />
      </Show>
      <StatusBar store={props.store} />
    </box>
  )
}
