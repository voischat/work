import type { WL_AudioPort, WLRingPlayer } from '@vois/weila-sdk-runtime/main/ptt-fsm'

export const noAudio: WL_AudioPort = {
  async init(): Promise<boolean> {
    return false
  },
  onAudioEvent(): void {},
  addAudioEventListener(): void {},
  removeAudioEventListener(): void {},
  putPlayerOpusData(): void {},
  async getPlayerPlayedMs(): Promise<number> {
    return 0
  },
  async openPlayer(): Promise<boolean> {
    return false
  },
  async closePlayer(): Promise<boolean> {
    return false
  },
  isPlayerStarted(): boolean {
    return false
  },
  async startPlay(): Promise<boolean> {
    return false
  },
  async stopPlay(): Promise<boolean> {
    return false
  },
  async pausePlay(): Promise<boolean> {
    return false
  },
  async resumePlay(): Promise<boolean> {
    return false
  },
  async openRecorder(): Promise<boolean> {
    return false
  },
  async closeRecorder(): Promise<boolean> {
    return false
  },
  async startRecord(): Promise<boolean> {
    return false
  },
  async stopRecord(): Promise<boolean> {
    return false
  },
}

export const noRing: WLRingPlayer = {
  async weila_playRing(): Promise<boolean> {
    return false
  },
}
