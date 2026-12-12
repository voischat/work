import 'fake-indexeddb/auto'
import { createCliRenderer } from '@opentui/core'
import { render } from '@opentui/solid'
import process from 'node:process'
import { createNodeCoreHost } from '@vois/weila-sdk-node'
import { App } from './App'
import { createAppHost, installProfileResolvers } from './app-host'
import { loadSavedAccounts, recordSuccessfulLogin, removeSavedAccount } from './auth-store'
import { createDemoHost } from './demo-host'
import { installKeys, type MessageScroller } from './keys'

async function main(): Promise<void> {
  if (!process.stdout.isTTY) {
    process.stderr.write('weila-tui 需要真实终端 (TTY) 运行\n')
    process.exit(1)
  }

  const demo = process.argv.includes('--demo')
  const renderer = await createCliRenderer({ exitOnCtrlC: true })
  const host = demo
    ? createDemoHost()
    : await createNodeCoreHost({
        appId: process.env.WEILA_TEST_APP_ID,
        appKey: process.env.WEILA_TEST_APP_KEY,
        webSock: process.env.WEILA_TEST_WSS,
        silenceTimingLogs: true,
      })

  if (!demo) installProfileResolvers(host)
  const scroller: MessageScroller = { current: undefined }
  const store = createAppHost(host, {
    defaults: {
      appId: process.env.WEILA_TEST_APP_ID ?? '',
      appKey: process.env.WEILA_TEST_APP_KEY ?? '',
      account: process.env.WEILA_TEST_ACCOUNT ?? (demo ? 'demo' : ''),
      password: process.env.WEILA_TEST_PASSWORD ?? (demo ? 'demo' : ''),
    },
    md5: process.env.WEILA_TEST_MD5 === 'true',
    savedAccounts: demo ? [] : loadSavedAccounts(),
    onLoginSuccess: demo
      ? undefined
      : (entry) => {
          recordSuccessfulLogin({ ...entry, webSock: process.env.WEILA_TEST_WSS })
        },
    onRemoveSavedAccount: demo ? undefined : removeSavedAccount,
  })

  function quit(): void {
    if (store.auth().status === 'logged-in') {
      host.core.weila_logout().catch(() => {})
    }

    renderer.destroy()
    process.exit(0)
  }

  await render(() => <App store={store} scroller={scroller} />, renderer)

  installKeys(renderer, store, quit, scroller)

  process.stdin.once('end', quit)
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exit(1)
})
