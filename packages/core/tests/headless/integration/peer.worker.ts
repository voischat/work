import 'fake-indexeddb/auto'
import { parentPort } from 'node:worker_threads'
import { createWeilaCore } from '../../../dist/node.mjs'
import { WL_ExtEventID } from '../../../dist/node.mjs'
import type { WL_IDbMsgDataType, WL_InitOptions, WeilaCore } from '../../../dist/node.mjs'

interface PeerCredentials {
  account: string
  password: string
  countryCode: string
}

interface PeerEnv {
  appId: string
  appKey: string
  webSock: string
  md5: boolean
}

interface PeerLoginCommand {
  id: number
  type: 'login'
  env: PeerEnv
  credentials: PeerCredentials
}

interface PeerWaitCommand {
  id: number
  type: 'waitMessage'
  senderId: string
  sessionType: number
  text?: string
  msgType?: WL_IDbMsgDataType
  sinceCreated?: number
  timeoutMs: number
}

interface PeerSendAudioCommand {
  id: number
  type: 'sendAudio'
  targetSessionId: string
  sessionType: number
}

interface PeerEventsCommand {
  id: number
  type: 'events'
}

interface PeerStopCommand {
  id: number
  type: 'stop'
}

type PeerCommand =
  | PeerLoginCommand
  | PeerWaitCommand
  | PeerSendAudioCommand
  | PeerEventsCommand
  | PeerStopCommand

interface PeerReply {
  id: number
  ok: boolean
  payload?: unknown
  error?: string
}

interface PeerLoginPayload {
  userId: number
  nick: string
}

interface PeerWaitPayload {
  message: PeerMessageRow | null
}

interface PeerEventsPayload {
  events: Array<{ eventId: WL_ExtEventID; text: string }>
}

type PeerPayload =
  | PeerLoginPayload
  | PeerWaitPayload
  | { sent: boolean }
  | PeerEventsPayload
  | { stopped: boolean }

interface PeerMessageRow {
  msgType: WL_IDbMsgDataType
  status: number
  frameCount?: number
  audioUrl: string
  created: number
  textData?: string
}

let core: WeilaCore | null = null
let events: Array<{ eventId: WL_ExtEventID; text: string }> = []

async function ensureCore(env: PeerEnv, credentials: PeerCredentials): Promise<WeilaCore> {
  if (core) return core

  const created = createWeilaCore()
  const initOptions: WL_InitOptions = { appId: env.appId, appKey: env.appKey }

  if (env.webSock) initOptions.webSock = env.webSock

  await created.weila_init(initOptions)
  await created.weila_login(credentials.account, credentials.password, credentials.countryCode, {
    md5: env.md5,
  })

  created.weila_onEvent((eventId, eventData) => {
    let text = ''

    try {
      text = JSON.stringify(eventData)
    } catch {
      text = '<unserializable>'
    }

    events.push({ eventId, text: text.slice(0, 500) })
  })

  core = created

  return created
}

async function waitMessage(command: PeerWaitCommand): Promise<PeerMessageRow | null> {
  const deadline = Date.now() + command.timeoutMs
  const active = core

  if (!active) throw new Error('peer core is not logged in')

  while (Date.now() < deadline) {
    const messages = await active.weila_getMsgDatas(command.senderId, command.sessionType, 0, 10)

    const found = messages.find((message) => {
      const textData = 'textData' in message ? message.textData : undefined

      if (command.text !== undefined && textData !== command.text) return false

      if (command.msgType !== undefined && message.msgType !== command.msgType) return false

      if (command.sinceCreated !== undefined && message.created < command.sinceCreated) return false

      return command.text !== undefined || command.msgType !== undefined
    })

    if (found) {
      return {
        msgType: found.msgType,
        status: found.status,
        frameCount: 'audioData' in found ? found.audioData?.frameCount : undefined,
        audioUrl: 'audioData' in found ? (found.audioData?.audioUrl ?? '') : '',
        created: found.created,
        textData: 'textData' in found ? found.textData : undefined,
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 500))
  }

  return null
}

async function handle(command: PeerCommand): Promise<PeerPayload> {
  switch (command.type) {
    case 'login': {
      const active = await ensureCore(command.env, command.credentials)
      const user = active.getLoginUserInfo()

      const deadline = Date.now() + 30_000

      while (Date.now() < deadline) {
        if (
          events.some(
            (event) =>
              event.eventId === WL_ExtEventID.WL_EXT_DATA_PREPARE_IND &&
              event.text.includes('"state":2'),
          )
        ) {
          break
        }

        await new Promise((resolve) => setTimeout(resolve, 500))
      }

      return { userId: user.userId, nick: user.nick }
    }

    case 'waitMessage':
      return { message: await waitMessage(command) }
    case 'sendAudio': {
      const active = core

      if (!active) throw new Error('peer core is not logged in')

      const sent = await active.weila_sendAudioMsgByData(
        command.targetSessionId,
        command.sessionType,
        {
          data: new Uint8Array(160).fill(7),
          frameCount: 4,
        },
      )

      return { sent }
    }

    case 'events':
      return { events }
    case 'stop': {
      await core?.weila_logout().catch(() => {})
      core = null

      return { stopped: true }
    }

    default: {
      throw new Error('unknown peer command')
    }
  }
}

if (!parentPort) throw new Error('peer worker requires a parent port')

parentPort.on('message', (command: PeerCommand) => {
  void handle(command)
    .then((payload) => {
      const reply: PeerReply = { id: command.id, ok: true, payload }

      parentPort?.postMessage(reply)
    })
    .catch((error: unknown) => {
      const reply: PeerReply = {
        id: command.id,
        ok: false,
        error: error instanceof Error ? error.message : String(error),
      }

      parentPort?.postMessage(reply)
    })
})
