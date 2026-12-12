import type { JSX } from 'solid-js'

export function App(props: { demo: boolean }): JSX.Element {
  return (
    <box style={{ flexDirection: 'column' }} width="100%" height="100%">
      <text content={`weila-tui ready (${props.demo ? 'demo' : 'live'})`} fg="green" />
    </box>
  )
}
