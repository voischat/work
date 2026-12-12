import { createWeilaCore as createComposedCore } from '@vois/weila-sdk-runtime/main/core'
import { WLAudio } from './audio/audio-manager'
import WeilaRingPlayer from './audio/ring-player'

export function createWeilaCore() {
  return createComposedCore(new WLAudio(), WeilaRingPlayer)
}
