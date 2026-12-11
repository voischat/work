#!/usr/bin/env node
import { createRequire } from 'node:module'
import process from 'node:process'
import repl from 'node:repl'
import { cac } from 'cac'
import { createCoreHost, type CoreHost } from './host.ts'

const require = createRequire(import.meta.url)

function hasVersion(value: unknown): value is { version: string } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'version' in value &&
    typeof value.version === 'string'
  )
}

const pkgJson: unknown = require('../package.json')
const pkgVersion = hasVersion(pkgJson) ? pkgJson.version : '0.0.0'

interface CommandOptions {
  json?: boolean
  env?: string
  logLevel?: 'debug' | 'info' | 'warn' | 'error'
  appId?: string
  appKey?: string
  webSock?: string
  account?: string
  password?: string
  countryCode?: string
  md5?: boolean
}

interface WlSessionExtra {
  sessionName?: string
  sessionAvatar?: string
  memberCount?: number
}

type WeilaSessionExtraParam = NonNullable<Parameters<CoreHost['core']['weila_startNewSession']>[2]>

function hasSessionExtra(extra: WlSessionExtra): extra is WeilaSessionExtraParam {
  return Object.keys(extra).length > 0
}

interface WlSessionRow {
  sessionId: string
  sessionType: number
  sessionName: string
  unreadCount: number
  lastMsgId: number
  readMsgId: number
  latestUpdate: number
}

type WeilaSession = ReturnType<CoreHost['core']['weila_getSessions']>[number]
type WeilaMsg = Awaited<ReturnType<CoreHost['core']['weila_getMsgDatas']>>[number]

function compactSession(session: WeilaSession): WlSessionRow {
  return {
    sessionId: session.sessionId,
    sessionType: session.sessionType,
    sessionName: session.sessionName ?? '',
    unreadCount: session.unreadCount ?? 0,
    lastMsgId: session.lastMsgId,
    readMsgId: session.readMsgId,
    latestUpdate: session.latestUpdate,
  }
}

interface WlMsgRow {
  comboId: string
  msgId: number
  senderId: number
  msgType: number
  status: number
  created: number
  textData?: string
  audioFrameCount?: number
  audioUrl?: string
  location?: unknown
}

function compactMsg(msg: WeilaMsg): WlMsgRow {
  const row: WlMsgRow = {
    comboId: msg.combo_id ?? '',
    msgId: msg.msgId ?? 0,
    senderId: msg.senderId,
    msgType: msg.msgType,
    status: msg.status,
    created: msg.created,
  }

  if ('textData' in msg) row.textData = msg.textData ?? ''
  if ('audioData' in msg) {
    row.audioFrameCount = msg.audioData?.frameCount ?? 0
    row.audioUrl = msg.audioData?.audioUrl ?? ''
  }
  if ('location' in msg) row.location = msg.location

  return row
}

function exitFlush(code: number): void {
  process.stdout.write('', () => process.exit(code))
}

function emit(value: Record<string, unknown>, options: CommandOptions): void {
  const indent = options.json ? 0 : 2
  process.stdout.write(`${JSON.stringify(value, null, indent)}\n`)
}

function fail(error: unknown, options: CommandOptions): void {
  const message = error instanceof Error ? error.message : String(error)

  emit({ ok: false, error: message }, options)
  exitFlush(1)
}

function resolveCredentials(options: CommandOptions): {
  account: string
  password: string
  countryCode: string
  md5: boolean
} | null {
  const account = options.account ?? process.env.WEILA_TEST_ACCOUNT
  const password = options.password ?? process.env.WEILA_TEST_PASSWORD

  if (!account || !password) return null

  return {
    account,
    password,
    countryCode: options.countryCode ?? process.env.WEILA_TEST_COUNTRY_CODE ?? '0',
    md5: options.md5 ?? process.env.WEILA_TEST_MD5 === 'true',
  }
}

async function loginWith(
  host: CoreHost,
  credentials: NonNullable<ReturnType<typeof resolveCredentials>>,
): Promise<void> {
  await host.core.weila_login(credentials.account, credentials.password, credentials.countryCode, {
    md5: credentials.md5,
  })
}

async function withHost(
  options: CommandOptions,
  run: (host: CoreHost) => Promise<Record<string, unknown>>,
  { skipLogin = false, skipLogout = false } = {},
): Promise<void> {
  try {
    if (options.env) process.loadEnvFile(options.env)

    const host = await createCoreHost({
      appId: options.appId ?? process.env.WEILA_TEST_APP_ID,
      appKey: options.appKey ?? process.env.WEILA_TEST_APP_KEY,
      webSock: options.webSock ?? process.env.WEILA_TEST_WSS,
      logLevel: options.logLevel,
      silenceTimingLogs: options.json === true,
    })

    if (!skipLogin) {
      const credentials = resolveCredentials(options)

      if (credentials) await loginWith(host, credentials)
    }

    const result = await run(host)

    emit({ ok: true, ...result }, options)

    if (!skipLogout) await host.core.weila_logout().catch(() => {})

    exitFlush(0)
  } catch (error) {
    fail(error, options)
  }
}

const cli = cac('weila')

cli
  .command('init', '初始化 core 并加载内置资源（不需要后端）')
  .action((options: CommandOptions) => withHost(options, async () => ({}), { skipLogin: true }))

cli
  .command('login [account]', '登录测试账号；凭证也接受 WEILA_TEST_* 环境变量')
  .action((account: string | undefined, options: CommandOptions) =>
    withHost(
      options,
      async (host) => {
        const credentials = resolveCredentials({ ...options, account: account ?? options.account })

        if (!credentials) {
          throw new Error(
            '缺少登录凭证：传 account 与 --password，或设置 WEILA_TEST_ACCOUNT/WEILA_TEST_PASSWORD',
          )
        }

        await loginWith(host, credentials)

        const user = host.core.getLoginUserInfo()
        const token = await host.core.weila_get_token()

        return {
          userId: user.userId,
          nick: user.nick,
          tokenLength: token.length,
        }
      },
      { skipLogin: true },
    ),
  )

cli.command('logout', '退出登录').action((options: CommandOptions) =>
  withHost(
    options,
    async (host) => {
      await host.core.weila_logout()

      return {}
    },
    { skipLogin: true },
  ),
)

cli.command('sessions', '列出已同步的会话').action((options: CommandOptions) =>
  withHost(options, async (host) => {
    const sessions = host.core.weila_getSessions().map(compactSession)

    return { count: sessions.length, sessions }
  }),
)

cli
  .command('messages <sessionId> <sessionType>', '拉取会话消息')
  .option('--count <n>', '条数', { default: 20 })
  .option('--from <msgId>', '起始 msgId', { default: 0 })
  .action(
    (
      sessionId: string,
      sessionType: string,
      options: CommandOptions & { count: number; from: number },
    ) =>
      withHost(options, async (host) => {
        const messages = await host.core.weila_getMsgDatas(
          sessionId,
          Number(sessionType),
          options.from,
          options.count,
        )

        return { count: messages.length, messages: messages.map(compactMsg) }
      }),
  )

cli
  .command('send-text <sessionId> <sessionType> <text>', '发送文本消息')
  .action((sessionId: string, sessionType: string, text: string, options: CommandOptions) =>
    withHost(options, async (host) => {
      const sent = await host.core.weila_sendTextMsg(sessionId, Number(sessionType), text)

      return { sent }
    }),
  )

cli
  .command('send-audio <sessionId> <sessionType>', '按裸数据发送音频消息（不需要麦克风）')
  .option('--frames <n>', '帧数', { default: 1 })
  .option('--bytes <n>', '数据字节数', { default: 160 })
  .action(
    (
      sessionId: string,
      sessionType: string,
      options: CommandOptions & { frames: number; bytes: number },
    ) =>
      withHost(options, async (host) => {
        const sent = await host.core.weila_sendAudioMsgByData(sessionId, Number(sessionType), {
          data: new Uint8Array(options.bytes).fill(7),
          frameCount: options.frames,
        })

        return { sent }
      }),
  )

cli
  .command('start-session <peerUserId> <sessionType>', '与对端账号建立会话')
  .option('--name <name>', '会话名')
  .option('--avatar <url>', '会话头像')
  .option('--member-count <n>', '成员数')
  .action(
    (
      peerUserId: string,
      sessionType: string,
      options: CommandOptions & { name?: string; avatar?: string; memberCount?: number },
    ) =>
      withHost(options, async (host) => {
        const extra: WlSessionExtra = {}

        if (options.name !== undefined) extra.sessionName = options.name
        if (options.avatar !== undefined) extra.sessionAvatar = options.avatar
        if (options.memberCount !== undefined) extra.memberCount = options.memberCount

        const sdkExtra = hasSessionExtra(extra) ? extra : undefined

        const session = await host.core.weila_startNewSession(
          peerUserId,
          Number(sessionType),
          sdkExtra,
        )

        return { session: session ? compactSession(session) : null }
      }),
  )

cli
  .command('get-setting <sessionId> <sessionType>', '读取会话设置')
  .action((sessionId: string, sessionType: string, options: CommandOptions) =>
    withHost(options, async (host) => {
      const setting = await host.core.weila_getSessionSetting(sessionId, Number(sessionType))

      return {
        setting: setting ? { mute: setting.mute, tts: setting.tts } : null,
      }
    }),
  )

cli
  .command('set-setting <sessionId> <sessionType>', '更新会话设置；--no- 前缀表示 false')
  .option('--mute', '静音')
  .option('--tts', '文字转语音')
  .action(
    (
      sessionId: string,
      sessionType: string,
      options: CommandOptions & { mute?: boolean; tts?: boolean },
    ) =>
      withHost(options, async (host) => {
        const params: Record<string, boolean> = {}

        if ('mute' in options) params.mute = Boolean(options.mute)
        if ('tts' in options) params.tts = Boolean(options.tts)

        if (Object.keys(params).length === 0) {
          throw new Error('至少传一个设置项，例如 --mute 或 --no-mute')
        }

        const updated = await host.core.weila_updateSessionSetting(
          sessionId,
          Number(sessionType),
          params,
        )

        return { updated }
      }),
  )

cli
  .command('mark-read <sessionId> <sessionType> <msgId>', '标记会话已读位置')
  .action((sessionId: string, sessionType: string, msgId: string, options: CommandOptions) =>
    withHost(options, async (host) => {
      const done = await host.core.weila_setSessionMsgRead(
        sessionId,
        Number(sessionType),
        Number(msgId),
      )

      return { done }
    }),
  )

cli
  .command('call <method> [jsonArgs]', '调用任意 core API；jsonArgs 是 JSON 数组形式的参数')
  .action((method: string, jsonArgs: string | undefined, options: CommandOptions) =>
    withHost(options, async (host) => {
      const fn = Object.entries(host.core).find(([name]) => name === method)?.[1]

      if (typeof fn !== 'function') {
        throw new Error(`未找到方法:${method}`)
      }

      const args = jsonArgs === undefined ? [] : JSON.parse(jsonArgs)

      if (!Array.isArray(args)) {
        throw new Error('jsonArgs 必须是 JSON 数组，例如 \'["a",1]\'')
      }

      // SAFETY: the entry value is guarded to be callable above; the JSON array carries its dynamic arguments.
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion
      const invoke = fn as (...callArgs: unknown[]) => unknown

      const result = await invoke(host.core, ...args)

      return { result: result === undefined ? null : result }
    }),
  )

cli
  .command('repl', '进入交互式 REPL；上下文里有 core、weila、events')
  .action((options: CommandOptions) => {
    void (async () => {
      try {
        if (options.env) process.loadEnvFile(options.env)

        const host = await createCoreHost({
          appId: options.appId ?? process.env.WEILA_TEST_APP_ID,
          appKey: options.appKey ?? process.env.WEILA_TEST_APP_KEY,
          webSock: options.webSock ?? process.env.WEILA_TEST_WSS,
          logLevel: options.logLevel,
          silenceTimingLogs: options.json === true,
        })

        const credentials = resolveCredentials(options)

        if (credentials) await loginWith(host, credentials)

        const shell = repl.start({ prompt: 'weila> ' })

        shell.context.core = host.core
        shell.context.weila = host.core
        shell.context.events = host.events

        shell.on('exit', () => {
          void host.core.weila_logout().catch(() => {})
          exitFlush(0)
        })
      } catch (error) {
        fail(error, options)
      }
    })()
  })

cli.option('--json', '单行 JSON 输出，便于脚本与 agent 消费')
cli.option('--env <file>', '先加载 env 文件再读取凭证')
cli.option('--log-level <level>', 'SDK 日志级别 debug|info|warn|error')
cli.option('--app-id <id>', '覆盖 WEILA_TEST_APP_ID')
cli.option('--app-key <key>', '覆盖 WEILA_TEST_APP_KEY')
cli.option('--web-sock <url>', '覆盖 WEILA_TEST_WSS')
cli.option('--account <account>', '覆盖 WEILA_TEST_ACCOUNT')
cli.option('--password <pw>', '覆盖 WEILA_TEST_PASSWORD')
cli.option('--country-code <cc>', '覆盖 WEILA_TEST_COUNTRY_CODE')
cli.option('--md5', '强制密码 MD5')

cli.help()
cli.version(pkgVersion)
cli.parse(process.argv, { run: false })

if (!cli.matchedCommand) {
  if (cli.args.length > 0) {
    emit({ ok: false, error: `未知命令:${cli.args.join(' ')}` }, {})
    exitFlush(1)
  } else {
    cli.outputHelp()
    exitFlush(0)
  }
} else {
  void Promise.resolve(cli.runMatchedCommand())
}
