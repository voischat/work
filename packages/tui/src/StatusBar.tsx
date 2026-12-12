import type { JSX } from 'solid-js'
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

  return user ? `${user.nick} (${user.weilaNum})` : '未登录'
}

function line(store: TuiStore): string {
  const notice = store.notice()
  const suffix = notice ? ` | ${notice}` : ''

  return `${statusLabel(store)} | ${accountLabel(store)} | 事件 ${store.eventCount()}${suffix}`
}

export function StatusBar(props: { store: TuiStore }): JSX.Element {
  return (
    <box style={{ flexDirection: 'row' }} height={1}>
      <text content={line(props.store)} width="100%" height={1} fg="gray" />
    </box>
  )
}
