import 'fake-indexeddb/auto'
import { createWeilaCore, setLogLevel } from '@vois/weila-sdk-core/node'
import type { WL_InitOptions, WeilaCore } from '@vois/weila-sdk-core/node'

interface WlEventRecord {
  eventId: number
  text: string
}

export interface CoreHostOptions {
  appId?: string
  appKey?: string
  webSock?: string
  logLevel?: 'debug' | 'info' | 'warn' | 'error'
  silenceTimingLogs?: boolean
}

export interface CoreHost {
  core: WeilaCore
  events: WlEventRecord[]
}

const MAX_EVENTS = 500

export async function createCoreHost(options: CoreHostOptions): Promise<CoreHost> {
  if (options.logLevel) setLogLevel(options.logLevel)

  if (options.silenceTimingLogs) {
    console.time = () => {}
    console.timeEnd = () => {}
  }

  const core = createWeilaCore()
  const events: WlEventRecord[] = []

  core.weila_onEvent((eventId, eventData) => {
    let text = ''

    try {
      text = JSON.stringify(eventData)
    } catch {
      text = '<unserializable event data>'
    }

    events.push({ eventId, text: text.slice(0, 2000) })

    if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS)
  })

  const initOptions: WL_InitOptions = {}

  if (options.appId !== undefined) initOptions.appId = options.appId
  if (options.appKey !== undefined) initOptions.appKey = options.appKey
  if (options.webSock !== undefined) initOptions.webSock = options.webSock

  await core.weila_init(Object.keys(initOptions).length > 0 ? initOptions : undefined)

  return { core, events }
}
