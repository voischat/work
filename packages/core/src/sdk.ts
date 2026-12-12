export { createWeilaCore } from './main/core'

export { createNodeCoreHost } from './node-host'

export type { WL_NodeHost, WL_NodeHostOptions, WlEventRecord } from './node-host'

export type { WeilaCore, WL_FileUploader, WL_InitOptions, WL_LoginOptions } from './main/core'

export { createWeilaAudioInitController } from './main/audio-init-controller'

export type {
  WL_AudioInitializable,
  WL_AudioInitController,
  WL_AudioInitControllerOptions,
} from './main/audio-init-controller'

export { calculateAudioDuration, getErrorMsg } from './main/utils'

export type { SetConfigDataParam } from './main/config'

export { setConfigData, WL_ConfigID } from './main/config'

export { createLogger, getLogLevel, setLogLevel } from './log/logger'

export type { Logger, LogLevel, LogLevelSetting } from './log/logger'

export * from './sdk-data'

const buildId = process.env.WL_BUILD_ID ?? 'dev'
export const WL_BUILD_ID = buildId
