import { createSignal, For, Show, type JSX } from 'solid-js'
import { LOGIN_FIELDS, type LoginField, type TuiStore } from './app-host'
import { HINTS_LOGIN, THEME } from './theme'

const FIELD_LABELS: Record<LoginField, string> = {
  appId: 'appId',
  appKey: 'appKey',
  account: '账号',
  password: '密码',
}

function emptyDrafts(defaults: Partial<Record<LoginField, string>>): Record<LoginField, string> {
  return {
    appId: defaults.appId ?? '',
    appKey: defaults.appKey ?? '',
    account: defaults.account ?? '',
    password: defaults.password ?? '',
  }
}

function displayName(entry: { label?: string; account: string }): string {
  return entry.label !== undefined && entry.label !== ''
    ? `${entry.label} (${entry.account})`
    : entry.account
}

function passwordHint(password: string): string {
  return '•'.repeat(Math.min(password.length, 8))
}

export function Login(props: { store: TuiStore }): JSX.Element {
  const [drafts, setDrafts] = createSignal<Record<LoginField, string>>(
    emptyDrafts(props.store.defaults),
  )
  const [hovered, setHovered] = createSignal<number | undefined>(undefined)

  function submit(): void {
    const values = drafts()

    props.store.submitLogin({
      appId: values.appId.trim(),
      appKey: values.appKey.trim(),
      account: values.account.trim(),
      password: values.password,
    })
  }

  const saved = () => props.store.savedAccounts()

  return (
    <box
      style={{
        flexDirection: 'column',
        paddingLeft: 2,
        paddingRight: 2,
        paddingTop: 1,
        gap: 1,
      }}
      flexGrow={1}
    >
      <text content="● 微喇终端" fg={THEME.accent} />
      <text content="选择帐号登录，或 Tab 手动输入" fg={THEME.dim} />
      <Show when={props.store.auth().status === 'error'} fallback={<box height={1} />}>
        <text content={`登录失败: ${props.store.auth().error ?? '未知错误'}`} fg={THEME.warn} />
      </Show>
      <Show when={saved().length > 0}>
        <text content="已保存的帐号" fg={THEME.dim} />
        <For each={saved()}>
          {(entry, index) => {
            const focused = () =>
              props.store.focus() === 'saved' && props.store.savedCursor() === index()
            const highlighted = () => focused() || hovered() === index()
            const handlers = {
              onMouseDown: () => props.store.submitSavedLogin(index()),
              onMouseOver: () => setHovered(index()),
              onMouseOut: () => setHovered(undefined),
            }

            return (
              <box
                style={{
                  flexDirection: 'row',
                  backgroundColor: highlighted() ? THEME.selectBg : '#00000000',
                }}
                width="100%"
                height={1}
                {...handlers}
              >
                <text content={focused() ? '▸ ' : '  '} fg={THEME.accent} {...handlers} />
                <text
                  content={` ${displayName(entry)}  ${passwordHint(entry.password)}`}
                  fg={highlighted() ? THEME.bright : THEME.fg}
                  flexGrow={1}
                  {...handlers}
                />
              </box>
            )
          }}
        </For>
      </Show>
      <For each={LOGIN_FIELDS}>
        {(field) => (
          <box style={{ flexDirection: 'row' }} height={1}>
            <text
              content={`${FIELD_LABELS[field]} >`}
              width={10}
              fg={props.store.focus() === field ? THEME.accent : THEME.dim}
            />
            <input
              flexGrow={1}
              focused={props.store.focus() === field}
              backgroundColor="#00000000"
              value={drafts()[field]}
              onInput={(value: string) => setDrafts({ ...drafts(), [field]: value })}
              onSubmit={() => submit()}
            />
          </box>
        )}
      </For>
      <Show
        when={saved().length > 0}
        fallback={<text content="Tab 切换输入项, Enter 登录" fg={THEME.dimmer} />}
      >
        <text content={HINTS_LOGIN} fg={THEME.dimmer} />
      </Show>
    </box>
  )
}
