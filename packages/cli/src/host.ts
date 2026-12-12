import 'fake-indexeddb/auto'
import { createNodeCoreHost } from '@vois/weila-sdk-core/node'
import type { WL_NodeHostOptions, WlEventRecord } from '@vois/weila-sdk-core/node'

export interface CoreHostOptions extends WL_NodeHostOptions {}

export interface CoreHost {
  core: import('@vois/weila-sdk-core/node').WeilaCore
  events: WlEventRecord[]
}

export async function createCoreHost(options: CoreHostOptions): Promise<CoreHost> {
  return createNodeCoreHost({
    appId: options.appId,
    appKey: options.appKey,
    webSock: options.webSock,
    logLevel: options.logLevel,
    silenceTimingLogs: options.silenceTimingLogs,
  })
}
