import 'fake-indexeddb/auto'
import { createNodeCoreHost } from '@vois/weila-sdk-node'
import type { WL_NodeHostOptions, WlEventRecord, WeilaCore } from '@vois/weila-sdk-node'

export interface CoreHostOptions extends WL_NodeHostOptions {}

export interface CoreHost {
  core: WeilaCore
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
