import { onScopeDispose, ref, toRaw, watch } from 'vue'
import type {
  WeilaCore,
  WL_ExtEventPayload,
  WL_IDbMsgData,
  WL_PttPlayInd,
} from '@vois/weila-sdk-core'
import {
  WL_ExtEventID,
  WL_IDbMsgDataType,
  WL_PttAudioPlaySource,
  WL_PttAudioPlayState,
} from '@vois/weila-sdk-core'

const PLAY_PROGRESS_INTERVAL_MS = 250

function isEventRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isPttPlayInd(value: unknown): value is WL_PttPlayInd {
  if (!isEventRecord(value) || !isEventRecord(value.indData)) return false
  if (!('source' in value.indData) || !('state' in value.indData)) return false
  return value.msgData === null || isEventRecord(value.msgData)
}

type AudioPlaybackCore = Pick<
  WeilaCore,
  | 'weila_getSinglePlayProgress'
  | 'weila_offEvent'
  | 'weila_onEvent'
  | 'weila_pauseSingle'
  | 'weila_playSingle'
  | 'weila_resumeSingle'
  | 'weila_stopSingle'
>

export interface UseWeilaAudioPlaybackOptions {
  getCore: () => AudioPlaybackCore | null
  onRealtimePttFinished?: () => unknown
}

export function useWeilaAudioPlayback({
  getCore,
  onRealtimePttFinished,
}: UseWeilaAudioPlaybackOptions) {
  const playingAudioId = ref<string | null>(null)
  const pausedAudioId = ref<string | null>(null)
  const playProgressMs = ref<number | null>(null)
  const realtimePttMessage = ref<WL_IDbMsgData | null>(null)
  const realtimePttPlaying = ref(false)
  const realtimePttMessageIds = new Set<string>()
  let progressTimer: ReturnType<typeof setInterval> | null = null

  function stopProgressPolling() {
    if (progressTimer !== null) {
      clearInterval(progressTimer)
      progressTimer = null
    }
  }

  onScopeDispose(stopProgressPolling)

  async function finishRealtimePttPlayback() {
    const completedMessageId = realtimePttMessage.value?.combo_id
    realtimePttPlaying.value = false

    if (realtimePttMessage.value) {
      await onRealtimePttFinished?.()
    }

    if (completedMessageId) {
      realtimePttMessageIds.delete(completedMessageId)
    }
    if (!completedMessageId || realtimePttMessage.value?.combo_id === completedMessageId) {
      realtimePttMessage.value = null
    }
  }

  function handleAudioPlayInd(event: WL_PttPlayInd) {
    const { indData, msgData } = event

    if (indData.source === WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM && msgData) {
      realtimePttMessage.value = msgData
      realtimePttMessageIds.add(msgData.combo_id)
      realtimePttPlaying.value = indData.state !== WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END
    }

    if (indData.state === WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END) {
      playingAudioId.value = null
      pausedAudioId.value = null
      playProgressMs.value = null
      void finishRealtimePttPlayback()
    }
  }

  const handlePttPlayEvent = (
    eventId: WL_ExtEventID,
    eventData: WL_ExtEventPayload | undefined,
  ) => {
    if (eventId === WL_ExtEventID.WL_EXT_PTT_PLAY_IND && isPttPlayInd(eventData)) {
      handleAudioPlayInd(eventData)
    }
  }

  watch(
    getCore,
    (core, _oldCore, onCleanup) => {
      if (!core) return

      core.weila_onEvent(handlePttPlayEvent)
      onCleanup(() => {
        core.weila_offEvent(handlePttPlayEvent)
      })
    },
    { immediate: true },
  )

  async function play(msg: WL_IDbMsgData): Promise<void> {
    if (msg.msgType !== WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE) return

    try {
      if (pausedAudioId.value === msg.combo_id) {
        pausedAudioId.value = null
        getCore()?.weila_resumeSingle()

        return
      }

      const audioMsg = toRaw(msg)
      await getCore()?.weila_stopSingle()
      const played = await getCore()?.weila_playSingle(audioMsg)
      if (audioMsg.audioData) {
        msg.audioData = { ...audioMsg.audioData }
      }

      if (played === false) return

      playingAudioId.value = msg.combo_id
    } catch (err) {
      console.error('[Weila:UI:useWeilaAudioPlayback] Failed to play audio:', err)
    }
  }

  function pause(msg: WL_IDbMsgData): void {
    if (playingAudioId.value !== msg.combo_id) return

    pausedAudioId.value = msg.combo_id
    getCore()?.weila_pauseSingle()
  }

  function isRealtimePttMessage(msg?: WL_IDbMsgData): boolean {
    return Boolean(
      msg &&
      (msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE ||
        (msg.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE && msg.pttData) ||
        realtimePttMessageIds.has(msg.combo_id)),
    )
  }

  watch(playingAudioId, (id, _oldId, onCleanup) => {
    stopProgressPolling()

    if (!id) {
      playProgressMs.value = null

      return
    }

    playProgressMs.value = 0
    progressTimer = setInterval(() => {
      getCore()
        ?.weila_getSinglePlayProgress()
        .then((ms) => {
          playProgressMs.value = ms
        })
        .catch(() => {})
    }, PLAY_PROGRESS_INTERVAL_MS)
    onCleanup(stopProgressPolling)
  })

  return {
    playingAudioId,
    pausedAudioId,
    playProgressMs,
    realtimePttMessage,
    realtimePttPlaying,
    play,
    pause,
    isRealtimePttMessage,
  }
}
