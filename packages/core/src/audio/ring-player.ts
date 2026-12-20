import { WLConfig, WL_ConfigID } from '@vois/weila-sdk-runtime/main/config'
import type { WLRingPlayer } from '@vois/weila-sdk-runtime/main/ptt-fsm'

export function createWeilaRingPlayer(): WLRingPlayer {
  const ringCache = new Map<number, string>()
  let ringAudio: HTMLAudioElement | null = null

  async function weila_playRing(id: WL_ConfigID): Promise<boolean> {
    let url = ''

    if (ringCache.has(id)) {
      url = ringCache.get(id) ?? ''
    } else {
      const configData = await WLConfig.getConfigData(id)

      if (!configData) {
        return false
      }

      url = configData.resource_url ?? ''

      if (!url) {
        return false
      }

      ringCache.set(id, url)
    }

    if (!ringAudio) {
      ringAudio = document.createElement('audio')
      ringAudio.id = 'ring'
      ringAudio.preload = 'auto'
    }

    ringAudio.pause()
    ringAudio.src = url

    return ringAudio
      .play()
      .then(() => true)
      .catch(() => false)
  }

  return { weila_playRing }
}
