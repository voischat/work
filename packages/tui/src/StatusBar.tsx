import { Show, type JSX } from 'solid-js'
import { HINTS_MAIN, THEME } from './theme'
import type { TuiStore } from './app-host'

function statusLabel(store: TuiStore): string {
  const status = store.auth().status

  if (status === 'logged-in') return store.synced() ? '已登录' : '同步中'
  if (status === 'logging-in') return '登录中'
  if (status === 'error') return '登录失败'
  return '未登录'
}

function accountLabel(store: TuiStore): string {
  const user = store.auth().user

  return user ? `${user.nick} (${user.weilaNum})` : ''
}

export function StatusBar(props: { store: TuiStore }): JSX.Element {
  const status = () => statusLabel(props.store)
  const notice = () => props.store.notice()

  return (
    <box style={{ flexDirection: 'column' }} paddingLeft={1}>
      <Show when={notice()}>
        <text content={`! ${notice()}`} fg={THEME.warn} />
      </Show>
      <box style={{ flexDirection: 'row' }} height={1}>
        <text
          content={`${status()}${accountLabel(props.store) ? ` · ${accountLabel(props.store)}` : ''} · 事件 ${props.store.eventCount()}`}
          fg={status() === 'logged-in' ? THEME.ok : status() === 'error' ? THEME.warn : THEME.dim}
        />
        <text content={`  ${HINTS_MAIN}`} fg={THEME.dimmer} />
      </box>
    </box>
  )
}
