import { vi } from 'vitest'
import type { Mock } from 'vitest'
import { WLAudioEvent } from '../audio/audio-data'
import type { WLPlayerType, WL_AudioEventPayload } from '../audio/audio-data'
import { WL_ConfigID } from '../main/config'
import type { WL_AudioPort, WLRingPlayer } from '../main/ptt-fsm'

export interface AudioPortFake extends WL_AudioPort {
  init: Mock<() => Promise<boolean>>
  onAudioEvent: Mock<(callback: (event: WLAudioEvent, data: WL_AudioEventPayload) => void) => void>
  addAudioEventListener: Mock<
    (callback: (event: WLAudioEvent, data: Uint8Array | number) => void) => void
  >
  removeAudioEventListener: Mock<
    (callback: (event: WLAudioEvent, data: Uint8Array | number) => void) => void
  >
  putPlayerOpusData: Mock<(playerType: WLPlayerType, opusData: Uint8Array[] | null) => void>
  getPlayerPlayedMs: Mock<(playerType: WLPlayerType) => Promise<number>>
  openPlayer: Mock<(playerType: WLPlayerType, sampleRate: number) => Promise<boolean>>
  closePlayer: Mock<(playerType: WLPlayerType) => Promise<boolean>>
  isPlayerStarted: Mock<(playerType: WLPlayerType) => boolean>
  startPlay: Mock<(playerType: WLPlayerType) => Promise<boolean>>
  stopPlay: Mock<(playerType: WLPlayerType) => Promise<boolean>>
  pausePlay: Mock<(playerType: WLPlayerType) => Promise<boolean>>
  resumePlay: Mock<(playerType: WLPlayerType) => Promise<boolean>>
  openRecorder: Mock<(sampleRate: number, bitRate: number) => Promise<boolean>>
  closeRecorder: Mock<() => Promise<boolean>>
  startRecord: Mock<() => Promise<boolean>>
  stopRecord: Mock<() => Promise<boolean>>
  emitRecorderFrame(data: Uint8Array): void
}

export interface RingPlayerFake extends WLRingPlayer {
  weila_playRing: Mock<(id: WL_ConfigID) => Promise<boolean>>
}

export function createAudioPortFake(): AudioPortFake {
  const recorderListeners: Array<(event: WLAudioEvent, data: Uint8Array | number) => void> = []

  return {
    init: vi.fn(async () => true),
    onAudioEvent: vi.fn(
      (_callback: (event: WLAudioEvent, data: WL_AudioEventPayload) => void) => {},
    ),
    addAudioEventListener: vi.fn(
      (callback: (event: WLAudioEvent, data: Uint8Array | number) => void) => {
        recorderListeners.push(callback)
      },
    ),
    removeAudioEventListener: vi.fn(
      (callback: (event: WLAudioEvent, data: Uint8Array | number) => void) => {
        const index = recorderListeners.indexOf(callback)

        if (index !== -1) recorderListeners.splice(index, 1)
      },
    ),
    putPlayerOpusData: vi.fn((_playerType: WLPlayerType, _opusData: Uint8Array[] | null) => {}),
    getPlayerPlayedMs: vi.fn(async (_playerType: WLPlayerType) => 0),
    openPlayer: vi.fn(async (_playerType: WLPlayerType, _sampleRate: number) => true),
    closePlayer: vi.fn(async (_playerType: WLPlayerType) => true),
    isPlayerStarted: vi.fn((_playerType: WLPlayerType) => false),
    startPlay: vi.fn(async (_playerType: WLPlayerType) => true),
    stopPlay: vi.fn(async (_playerType: WLPlayerType) => true),
    pausePlay: vi.fn(async (_playerType: WLPlayerType) => true),
    resumePlay: vi.fn(async (_playerType: WLPlayerType) => true),
    openRecorder: vi.fn(async (_sampleRate: number, _bitRate: number) => true),
    closeRecorder: vi.fn(async () => true),
    startRecord: vi.fn(async () => true),
    stopRecord: vi.fn(async () => true),
    emitRecorderFrame: (data: Uint8Array): void => {
      for (const listener of recorderListeners) {
        listener(WLAudioEvent.WL_AUDIO_OPUS_CODED_DATA_IND, data)
      }
    },
  }
}

export function createRingPlayerFake(): RingPlayerFake {
  return { weila_playRing: vi.fn(async (_id: WL_ConfigID) => true) }
}
