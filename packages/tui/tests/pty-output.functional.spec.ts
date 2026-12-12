import { spawn } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const TUI_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..')

const ESC = String.fromCharCode(27)
const BEL = String.fromCharCode(7)
const ST = ESC + '\\\\'

const ANSI = new RegExp(
  ESC +
    '\\[[0-9;?]*[a-zA-Z]|' +
    ESC +
    '\\][^' +
    BEL +
    ESC +
    ']*(?:' +
    BEL +
    '|' +
    ST +
    ')|' +
    ESC +
    '_[^' +
    ESC +
    ']*' +
    ST +
    '|' +
    ESC +
    '[()][0-9A-B]',
  'g',
)

const APC = new RegExp(ESC + '_G([^' + ESC + ']*)' + ST, 'g')

interface PlainText {
  text: string
  at: number[]
}

function plainText(raw: string): PlainText {
  let text = ''
  const at: number[] = []
  let last = 0

  for (const match of raw.matchAll(ANSI)) {
    for (let i = last; i < match.index; i++) {
      text += raw[i]
      at.push(i)
    }
    last = match.index + match[0].length
  }

  for (let i = last; i < raw.length; i++) {
    text += raw[i]
    at.push(i)
  }

  return { text, at }
}

function plainOffset(plain: PlainText, needle: string): number {
  const index = plain.text.indexOf(needle)

  return index === -1 ? Number.POSITIVE_INFINITY : plain.at[index]
}

function plainLastOffset(plain: PlainText, needle: string): number {
  const index = plain.text.lastIndexOf(needle)

  return index === -1 ? Number.NEGATIVE_INFINITY : plain.at[index]
}

interface PtyStep {
  atMs: number
  bytes: string
}

async function captureDemoPty(steps: PtyStep[], env?: Record<string, string>): Promise<string> {
  const child = spawn(
    'python3',
    [
      join(TUI_ROOT, 'scripts', 'pty-drive.py'),
      JSON.stringify({
        cmd: [
          process.execPath,
          '--conditions=browser',
          '--experimental-ffi',
          join(TUI_ROOT, 'dist', 'main.js'),
          '--demo',
        ],
        env: env ?? {},
        steps,
        timeoutMs: 38000,
      }),
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )

  let stderr = ''
  const chunks: Buffer[] = []

  child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk))
  child.stderr.on('data', (chunk: Buffer) => {
    stderr += chunk.toString('utf-8')
  })

  const exited = new Promise<void>((resolve, reject) => {
    child.on('exit', (code) => {
      if (code === 0) resolve()
      else reject(new Error(`pty driver exited ${code}: ${stderr.slice(0, 400)}`))
    })
    child.on('error', reject)
  })

  await exited

  return Buffer.concat(chunks).toString('utf-8')
}

const LOGIN = { atMs: 2000, bytes: '\r' }
const SELECT_RICH = { atMs: 4500, bytes: '\x1b[B\x1b[B\x1b[B' }
const QUIT = { atMs: 20000, bytes: '\x03' }

it('paints every rich message type and falls back to block glyphs without kitty', async () => {
  const raw = await captureDemoPty([
    LOGIN,
    SELECT_RICH,
    { atMs: 7000, bytes: '\x1b[5~\x1b[5~' },
    QUIT,
  ])
  const plain = plainText(raw)

  expect(plain.text).toContain('[语音] 0:03')
  expect(plain.text).toContain('[对讲] 0:02')
  expect(plain.text).toContain('[视频] 部署录像.mp4')
  expect(plain.text).toContain('[文件] 回归报告.pdf')
  expect(plain.text).toContain('1.0 MB')
  expect(plain.text).toContain('天安门广场')
  expect(plain.text).toContain('天安门广场 北京市东城区')
  expect(plain.text).toContain('对方撤回了一条消息')
  expect(plain.text).toContain('赵工 加入了会话')
  expect(plain.text).toContain('workbench')
  expect(plain.text).toContain('/status')
  expect(plain.text).toContain('[不支持的消息类型]')
  expect(plain.text).toContain('█')

  const apcs = [...raw.matchAll(APC)]

  expect(apcs.some((apc) => apc[1].startsWith('a=t'))).toBe(false)
}, 30000)

it('emits real kitty graphics transmits when the terminal reports kitty', async () => {
  const raw = await captureDemoPty(
    [LOGIN, SELECT_RICH, { atMs: 7000, bytes: '\x1b[5~\x1b[5~' }, QUIT],
    { OPENTUI_IMAGE_PROTOCOL: 'kitty' },
  )

  const apcs = [...raw.matchAll(APC)]
  const transmit = apcs.find((apc) => apc[1].startsWith('a=t'))
  const placed = apcs.find((apc) => apc[1].startsWith('a=p'))

  expect(transmit).toBeDefined()
  expect(transmit?.[1]).toContain(';iVBORw0KGgo')
  expect(placed?.[1]).toContain('c=28')
}, 30000)

it('switches sessions on an injected SGR mouse click', async () => {
  const raw = await captureDemoPty([
    LOGIN,
    { atMs: 4500, bytes: '\x1b[<0;10;3M\x1b[<0;10;3m' },
    QUIT,
  ])
  const plain = plainText(raw)

  expect(plain.text).toContain('早,今天的联调环境建好了')
  expect(plain.text).toContain('语音那边的帧率问题复现了吗')
  expect(plainOffset(plain, '语音那边的帧率问题复现了吗')).toBeGreaterThan(
    plainLastOffset(plain, '早,今天的联调环境建好了'),
  )
}, 30000)
