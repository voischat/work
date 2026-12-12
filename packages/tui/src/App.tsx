import { Show, type JSX } from 'solid-js'
import { Login } from './Login'
import { Messages } from './Messages'
import { SessionList } from './SessionList'
import { StatusBar } from './StatusBar'
import type { TuiStore } from './app-host'
import type { MessageScroller } from './keys'

function Composer(props: { store: TuiStore }): JSX.Element {
  return (
    <box
      style={{ flexDirection: 'row' }}
      height={1}
      onMouseDown={() => props.store.setFocus('composer')}
    >
      <text content={'> '} fg="cyan" onMouseDown={() => props.store.setFocus('composer')} />
      <input
        flexGrow={1}
        focused={props.store.focus() === 'composer'}
        placeholder="输入消息, Enter 发送"
        value={props.store.draft()}
        onInput={(value: string) => {
          if (value !== props.store.draft()) props.store.setDraft(value)
        }}
        onSubmit={(value: string) => {
          props.store.sendMessage(value)
          props.store.setDraft('')
        }}
      />
    </box>
  )
}

export function App(props: { store: TuiStore; scroller: MessageScroller }): JSX.Element {
  return (
    <box style={{ flexDirection: 'column' }} width="100%" height="100%">
      <Show
        when={props.store.auth().status === 'logged-in'}
        fallback={<Login store={props.store} />}
      >
        <box style={{ flexDirection: 'row' }} flexGrow={1}>
          <SessionList store={props.store} />
          <Messages store={props.store} scroller={props.scroller} />
        </box>
        <Composer store={props.store} />
      </Show>
      <StatusBar store={props.store} />
    </box>
  )
}
