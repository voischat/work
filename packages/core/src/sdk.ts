export { createWeilaCore } from './core'

export { createNodeCoreHost } from './node-host'

export type { WL_NodeHost, WL_NodeHostOptions, WlEventRecord } from './node-host'

export type {
  WeilaCore,
  WL_FileUploader,
  WL_InitOptions,
  WL_LoginOptions,
} from '@vois/weila-sdk-runtime/main/core'

export { createWeilaAudioInitController } from '@vois/weila-sdk-runtime/main/audio-init-controller'

export type {
  WL_AudioInitializable,
  WL_AudioInitController,
  WL_AudioInitControllerOptions,
} from '@vois/weila-sdk-runtime/main/audio-init-controller'

export { calculateAudioDuration, getErrorMsg } from '@vois/weila-sdk-runtime/main/utils'

export type { SetConfigDataParam } from '@vois/weila-sdk-runtime/main/config'

export { setConfigData, WL_ConfigID } from '@vois/weila-sdk-runtime/main/config'

export { createLogger, getLogLevel, setLogLevel } from '@vois/weila-sdk-runtime/log/logger'

export type { Logger, LogLevel, LogLevelSetting } from '@vois/weila-sdk-runtime/log/logger'

export * from './sdk-data'

const buildId = process.env.WL_BUILD_ID ?? 'dev'
export const WL_BUILD_ID = buildId
