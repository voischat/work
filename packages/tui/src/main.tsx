import { createCliRenderer } from '@opentui/core'
import { render } from '@opentui/solid'
import process from 'node:process'
import { App } from './App'

async function main(): Promise<void> {
  if (!process.stdout.isTTY) {
    process.stderr.write('weila-tui 需要真实终端 (TTY) 运行\n')
    process.exit(1)
  }

  const demo = process.argv.includes('--demo')
  const renderer = await createCliRenderer({ exitOnCtrlC: true })

  await render(() => <App demo={demo} />, renderer)
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
  process.exit(1)
})
