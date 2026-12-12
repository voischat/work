import { createWeilaCore } from '@vois/weila-sdk-runtime/main/core'
import { setLogLevel } from '@vois/weila-sdk-runtime/log/logger'
import type { WL_InitOptions, WeilaCore } from '@vois/weila-sdk-runtime/main/core'
import type { WL_AudioPort, WLRingPlayer } from '@vois/weila-sdk-runtime/main/ptt-fsm'
import { noAudio, noRing } from './no-audio'

export interface WL_NodeHostOptions {
  appId?: string
  appKey?: string
  webSock?: string
  logLevel?: 'debug' | 'info' | 'warn' | 'error'
  silenceTimingLogs?: boolean
  audio?: WL_AudioPort
  ring?: WLRingPlayer
}

export interface WlEventRecord {
  eventId: number
  text: string
}

export interface WL_NodeHost {
  core: WeilaCore
  events: WlEventRecord[]
}

const MAX_EVENTS = 500

export async function createNodeCoreHost(options: WL_NodeHostOptions = {}): Promise<WL_NodeHost> {
  if (options.logLevel) setLogLevel(options.logLevel)

  if (options.silenceTimingLogs) {
    console.time = () => {}

    console.timeEnd = () => {}
  }

  const core = createWeilaCore(options.audio ?? noAudio, options.ring ?? noRing)
  const events: WlEventRecord[] = []

  core.weila_onEvent((eventId, eventData) => {
    let text = ''

    try {
      text = JSON.stringify(eventData)
    } catch {
      text = '<unserializable>'
    }

    events.push({ eventId, text: text.slice(0, 500) })

    if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS)
  })

  const initOptions: WL_InitOptions = {}

  if (options.appId !== undefined) initOptions.appId = options.appId

  if (options.appKey !== undefined) initOptions.appKey = options.appKey

  if (options.webSock !== undefined) initOptions.webSock = options.webSock

  await core.weila_init(Object.keys(initOptions).length > 0 ? initOptions : undefined)

  return { core, events }
}
