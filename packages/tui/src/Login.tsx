import { createSignal, For, Show, type JSX } from 'solid-js'
import { LOGIN_FIELDS, type LoginField, type TuiStore } from './app-host'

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

export function Login(props: { store: TuiStore }): JSX.Element {
  const [drafts, setDrafts] = createSignal<Record<LoginField, string>>(
    emptyDrafts(props.store.defaults),
  )

  function submit(): void {
    const values = drafts()

    props.store.submitLogin({
      appId: values.appId.trim(),
      appKey: values.appKey.trim(),
      account: values.account.trim(),
      password: values.password,
    })
  }

  return (
    <box
      style={{
        flexDirection: 'column',
        border: true,
        borderColor: 'cyan',
        paddingLeft: 3,
        paddingRight: 3,
        paddingTop: 1,
        paddingBottom: 1,
        gap: 1,
      }}
      title="微喇终端登录"
      width={64}
    >
      <Show when={props.store.auth().status === 'error'} fallback={<text content="" />}>
        <text content={`登录失败: ${props.store.auth().error ?? '未知错误'}`} fg="red" />
      </Show>
      <For each={LOGIN_FIELDS}>
        {(field) => (
          <box style={{ flexDirection: 'row' }} height={1}>
            <text
              content={`${FIELD_LABELS[field]}: `}
              width={8}
              fg={props.store.focus() === field ? 'cyan' : 'white'}
            />
            <input
              flexGrow={1}
              focused={props.store.focus() === field}
              value={drafts()[field]}
              onInput={(value: string) => setDrafts({ ...drafts(), [field]: value })}
              onSubmit={() => submit()}
            />
          </box>
        )}
      </For>
      <text content="Tab 切换输入项, Enter 登录" fg="gray" />
    </box>
  )
}
