import { fsmEvents, pttFsm } from '../fsm/machines'
import type {
  PttFsmContext,
  PttFsmEvent,
  PttFsmUserEvent,
  PttTalkBurst,
  StartPlaybackFamily,
  StartPlaybackInput,
} from '../fsm/machines'
import { WL_PttAudioItem, WL_PttFsmListener, WL_PttPackType, WL_PttPayload } from './internal-data'
import {
  WL_AudioMsgData,
  WL_IDbAudioData,
  WL_IDbMsgData,
  WL_IDbMsgDataStatus,
  WL_IDbMsgDataType,
  WL_PttMsgData,
} from '../database/db-data'
import { WeilaDB } from '../database/db'
import { createLogger } from '../log/logger'
import { toError } from './utils'
import { createActor, fromCallback, fromPromise } from 'xstate'
import type { StateValue } from 'xstate'
import { WLAudioEvent, WLPlayerType } from '../audio/audio-data'
import type { WL_AudioEventPayload } from '../audio/audio-data'
import { WL_ConfigID } from './config'
import {
  calculateOpusDataFrame,
  decompositionAudioData,
  fetchWithTimeout,
  getOpusDataListFromPttData,
  packPttPacket,
} from './utils'
import { WL_PttAudioPlaySource, WL_PttAudioPlayState, WL_PttPlayIndData } from './external-data'

const log = createLogger('FSM')

interface WL_PttMsgDataResult {
  msgData: WL_AudioMsgData
  isNewAudioItem: boolean
}

type PttState = {
  value: StateValue
  historyValue: unknown
  context: PttFsmContext
  matches: (partialStateValue: string | Record<string, string>) => boolean
  machine: { id: string }
  getMeta: () => Record<string, { playType?: WLPlayerType } | undefined>
}

interface PttActionArgs {
  context: PttFsmContext
  event: PttFsmEvent
}

type PttActor = {
  getSnapshot(): PttState
  subscribe(observer: (state: PttState) => void): { unsubscribe(): void }
  send(event: PttFsmEvent): void
  start(): void
}

export type WLRingPlayer = { weila_playRing(id: WL_ConfigID): Promise<boolean> }

export interface WL_AudioPort {
  init(): Promise<boolean>
  onAudioEvent(callback: (event: WLAudioEvent, data: WL_AudioEventPayload) => void): void
  addAudioEventListener(callback: (event: WLAudioEvent, data: Uint8Array | number) => void): void
  removeAudioEventListener(callback: (event: WLAudioEvent, data: Uint8Array | number) => void): void
  putPlayerOpusData(playerType: WLPlayerType, opusData: Uint8Array[] | null): void
  getPlayerPlayedMs(playerType: WLPlayerType): Promise<number>
  openPlayer(playerType: WLPlayerType, sampleRate: number): Promise<boolean>
  closePlayer(playerType: WLPlayerType): Promise<boolean>
  isPlayerStarted(playerType: WLPlayerType): boolean
  startPlay(playerType: WLPlayerType): Promise<boolean>
  stopPlay(playerType: WLPlayerType): Promise<boolean>
  pausePlay(playerType: WLPlayerType): Promise<boolean>
  resumePlay(playerType: WLPlayerType): Promise<boolean>
  openRecorder(sampleRate: number, bitRate: number): Promise<boolean>
  closeRecorder(): Promise<boolean>
  startRecord(): Promise<boolean>
  stopRecord(): Promise<boolean>
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function toLiveAudioMsgData(msgData: WL_PttMsgData): WL_AudioMsgData {
  return {
    ...msgData,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
    audioData: { frameCount: 0, data: new Uint8Array(0) },
  }
}

const PLAY_DELAY = 200
const RECENT_COMPLETED_PTT_LIMIT = 100
const FRAME_COUNT = 25

export interface PttFsmController {
  readonly service: PttActor
  initAudio(): Promise<boolean>
  playSingle(msgData: WL_IDbMsgData): Promise<boolean>
  playHistory(msgDatas: WL_IDbMsgData[]): Promise<boolean>
  requestTalk(): Promise<boolean>
  releaseTalkByError(): Promise<boolean>
  releaseTalk(): Promise<boolean>
  stopPlayAudio(): void
  waitForIdle(timeoutMs?: number): Promise<void>
  playNext(): void
  pausePlayAudio(): void
  resumePlayAudio(): void
  getPlayProgressMs(): Promise<number>
  putAudioMsgData(msgData: WL_IDbMsgData, shouldSave: boolean): void
  putPttMsgData(msgData: WL_PttMsgData): Promise<WL_PttMsgDataResult>
  isIdle(): boolean
  nextSeq(): number
  peekSeq(): number
}

function getPttAudioItemId(msgData: WL_PttMsgData): string {
  return [msgData.sessionId, msgData.sessionType, msgData.senderId, msgData.pttData.seq].join('_')
}

function getPttAudioSource(playerType: WLPlayerType): WL_PttAudioPlaySource {
  let source = WL_PttAudioPlaySource.PTT_AUDIO_SRC_HISTORY

  switch (playerType) {
    case WLPlayerType.WL_PTT_HISTORY_PLAYER:
      {
        source = WL_PttAudioPlaySource.PTT_AUDIO_SRC_HISTORY
      }

      break

    case WLPlayerType.WL_PTT_SINGLE_PLAYER:
      {
        source = WL_PttAudioPlaySource.PTT_AUDIO_SRC_SINGLE
      }

      break

    case WLPlayerType.WL_PTT_STREAM_PLAYER:
      {
        source = WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM
      }

      break
  }

  return source
}

function onExitRealtime({ event }: PttActionArgs) {
  log.info('onExitRealtime', event.type)
}

function onSinglePlayEntry({ context, event }: PttActionArgs) {
  log.info('onSinglePlayEntry', event)

  if (event.type === 'FSM_PLAY_SINGLE_EVT') {
    context.singlePttPlayItem = event.data
  }
}

function onSinglePlayExit({ event }: PttActionArgs) {
  log.info('onSinglePlayExit', event)
}

function onEnterRealtime({ context, event }: PttActionArgs) {
  log.info('onEnterRealtime', event.type, event)

  if (event.type === 'FSM_PLAY_REALTIME_EVT') {
    context.streamPttPlayItem = event.data
  }
}

function onPttPayloadWaiting({ event }: PttActionArgs) {
  log.info('进入了Waiting状态', event.type)
}

function onHistoryPlaying({ context, event }: PttActionArgs) {
  if (event.type === fsmEvents.FSM_PLAY_HISTORY_EVT) {
    context.historyPttPlayIndex = 0
    context.historyPttPlayItems = event.data
  }
}

function onPlayNextItem({ event }: PttActionArgs) {
  log.info('onPlayNextItem', event.type)
}

function onRequestTalkResult({ context, event }: PttActionArgs) {
  log.info('onRequestTalkResult', event)

  const talk = context.talk

  if (!talk) return

  if ('error' in event) {
    talk.callback.reject(toError(event.error))

    return
  }

  talk.seqOfPackage = 0
  talk.curMarker = WL_PttPackType.PTT_FIRST_PACK
  talk.frameBuffer = []
  talk.callback.resolve(true)
}

function appendBurstFrame({ context, event }: PttActionArgs) {
  if (event.type !== 'FSM_PTT_CODED_DATA_EVT') return

  const talk = context.talk

  if (!talk?.frameBuffer) return

  if (
    talk.curMarker === WL_PttPackType.PTT_END_PACK ||
    talk.curMarker === WL_PttPackType.PTT_WHOLE_PACK
  ) {
    return
  }

  talk.frameBuffer.push(event.data)
}

function onReleaseTalk({ context, event }: PttActionArgs) {
  const talk = context.talk

  if (!talk || event.type !== 'FSM_REL_TALK_EVT') return

  talk.stopByErr = event.data?.stopByErr ?? false

  if (talk.curMarker !== null) {
    talk.curMarker = WL_PttPackType.PTT_END_PACK
  }

  talk.callback.resolve(false)
}

function rejectTalkRequest({ event }: PttActionArgs) {
  if (event.type !== 'FSM_REQ_TALK_EVT' || !event.data) return

  event.data.callback.reject(new Error('对讲请求已在进行中'))
}

function burstPacketFull(context: PttFsmContext): boolean {
  return (context.talk?.frameBuffer?.length ?? 0) >= FRAME_COUNT - 1
}

function onStopPttPlay({ context }: PttActionArgs) {
  context.playingAudioList = []
  context.playingAudioMap.clear()
  context.streamPttPlayItem = null
}

function onTalking() {
  log.info('onTalking')
}

function fillPttAudioData(audioItem: WL_PttAudioItem, msgData: WL_PttMsgData) {
  const pttData = msgData.pttData
  const audioData = audioItem.msgData.audioData
  const currentData = audioData.data ?? new Uint8Array(0)
  const newBufferLength = currentData.length + pttData.data.length
  const newBuffer = new Uint8Array(newBufferLength)
  newBuffer.set(currentData, 0)
  newBuffer.set(pttData.data, currentData.length)
  audioData.data = newBuffer
  audioData.frameCount += pttData.frameCount
}

function getAudioMsgDataPriority(_msgData: WL_IDbMsgData): number {
  return 0
}

async function canAudioMsgDataPlay(msgData: WL_IDbMsgData): Promise<boolean> {
  const sessionSetting = await WeilaDB.getInstance().getSessionSetting(
    msgData.sessionId,
    msgData.sessionType,
  )

  if (sessionSetting) {
    return !sessionSetting.mute
  }

  return true
}

export function createPttFsm(
  listener: WL_PttFsmListener,
  audio: WL_AudioPort,
  ring: WLRingPlayer,
): PttFsmController {
  let service: PttActor
  let pttSeq = 0

  const hostMachine = pttFsm.provide({
    actions: {
      onIdle,
      onPttPayloadPlaying,
      onPttPayloadWaiting,
      feedData,
      onEnterRealtime,
      onExitRealtime,
      onPlayItemFinish,
      onSinglePlayEntry,
      onSinglePlayExit,
      onSinglePlayFinish,
      onHistoryPlaying,
      onPlayNextItem,
      onPlayHistoryItemFinish,
      onTalking,
      stopPlay,
      onStopPttPlay,
      onRequestTalkResult: (args: PttActionArgs) => {
        pttSeq++
        onRequestTalkResult(args)
      },
      stopAndPlayNext,
      onPausePlay,
      onResumePlay,
      appendBurstFrame,
      emitBurstPacket,
      onReleaseTalk,
      rejectTalkRequest,
    },
    guards: {
      burstPacketFull: ({ context: guardContext }: { context: PttFsmContext }) =>
        burstPacketFull(guardContext),
    },
    actors: {
      checkHistoryList: fromPromise(() => checkHistoryList()),
      checkPttPlayingList: fromPromise(() => checkPttPlayingList()),
      startPlayback: fromPromise(({ input }: { input: StartPlaybackInput }) =>
        runStartPlayback(input),
      ),
      finishStop: fromPromise(({ input }: { input: { playerType: WLPlayerType | null } }) =>
        finishStopPlayback(input),
      ),
      startTalking: fromPromise(() => startTalking()),
      stopTalk: fromPromise(({ input }: { input: PttTalkBurst | null }) => stopTalk(input)),
      recorderFrames: fromCallback<PttFsmUserEvent>(({ sendBack }) => {
        const audioListener = (event: WLAudioEvent, data: WL_AudioEventPayload) => {
          if (event === WLAudioEvent.WL_AUDIO_OPUS_CODED_DATA_IND) {
            sendBack({ type: 'FSM_PTT_CODED_DATA_EVT', data })
          }
        }

        audio.addAudioEventListener(audioListener)

        return () => audio.removeAudioEventListener(audioListener)
      }),
    },
  })

  service = createActor(hostMachine)
  audio.onAudioEvent(onAudioMessage)
  service.start()

  function pttContext(): PttFsmContext {
    return service.getSnapshot().context
  }

  function rememberCompletedAudio(id: string, msgData: WL_AudioMsgData): void {
    const context = pttContext()

    context.recentCompletedAudioMap.set(id, msgData)

    if (context.recentCompletedAudioMap.size > RECENT_COMPLETED_PTT_LIMIT) {
      const [oldestId] = context.recentCompletedAudioMap.keys()

      context.recentCompletedAudioMap.delete(oldestId)
    }
  }

  function onIdle({ context }: PttActionArgs) {
    notifyPttDataReady(context).catch((_reason) => {})
  }

  function onPttPayloadPlaying({ context, event }: PttActionArgs) {
    log.info('进入了Playing状态', event, context)

    if (event.type === 'FSM_FEED_PTT_PAYLOAD_EVT') {
      feedAudioPayload(event.data, event.data.playerType)
    } else if (event.type === 'FSM_PLAY_NEXT_PTT_ITEM_EVT' && event.data) {
      const audioItem = event.data

      void ring
        .weila_playRing(WL_ConfigID.WL_RES_RING_START_PLAY_ID)
        .then((_playRet) => {
          log.info('播放铃声成功')
        })
        .finally(() => {
          onPlayInd(audioItem, audioItem.playerType, WL_PttAudioPlayState.PTT_AUDIO_PLAYING_START)
          setTimeout(() => {
            feedAudioPayload(audioItem, audioItem.playerType)
          }, PLAY_DELAY)
        })
    }
  }

  function onPlayItemFinish({ context, event }: PttActionArgs) {
    log.info('onPlayItemFinish', event.type)
    const audioItemId = context.playingAudioList.shift()

    if (audioItemId !== undefined) {
      context.playingAudioMap.delete(audioItemId)
    }

    log.info('after finish', context.playingAudioList, context.playingAudioMap)

    context.streamPttPlayItem = null
    void ring.weila_playRing(WL_ConfigID.WL_RES_RING_STOP_PLAY_ID).finally(() => {
      service.send({ type: fsmEvents.FSM_PTT_CHECK_RESOURCE_EVT })

      onPlayInd(null, WLPlayerType.WL_PTT_STREAM_PLAYER, WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END)
    })
  }

  function onPlayInd(
    audioItem: WL_PttAudioItem | null | undefined,
    playerType: WLPlayerType,
    state: WL_PttAudioPlayState,
  ) {
    const playIndData: WL_PttPlayIndData = {
      state,
      source: getPttAudioSource(playerType),
    }

    listener.onPlayInd(audioItem, playIndData)
  }

  function onSinglePlayFinish({ event }: PttActionArgs) {
    log.info('onSinglePlayFinish', event)
    void ring.weila_playRing(WL_ConfigID.WL_RES_RING_STOP_PLAY_ID).finally(() => {
      service.send({ type: fsmEvents.FSM_PLAY_END_EVT })
    })
  }

  function feedData({ event }: PttActionArgs) {
    if (event.type !== 'FSM_FEED_PTT_PAYLOAD_EVT') return

    log.info('喂PTT数据:', event.data)
    feedAudioPayload(event.data, event.data.playerType)
  }

  function playbackItem(
    family: StartPlaybackFamily,
    context: PttFsmContext = pttContext(),
  ): WL_PttAudioItem | null | undefined {
    if (family === 'realtime') {
      return context.streamPttPlayItem
    }

    if (family === 'single') {
      return context.singlePttPlayItem
    }

    return context.historyPttPlayItems?.[context.historyPttPlayIndex]
  }

  function isPlaybackFamilyActive(family: StartPlaybackInput['family']): boolean {
    const state = service.getSnapshot()

    if (family === 'realtime') return state.matches('realtimePlaying')

    if (family === 'history') return state.matches('historyPlaying')

    return state.matches('singlePlaying')
  }

  async function runStartPlayback(input: StartPlaybackInput): Promise<void> {
    try {
      await audio.openPlayer(input.playerType, 16000)

      if (!isPlaybackFamilyActive(input.family)) {
        await audio.closePlayer(input.playerType).catch(() => {})

        return
      }

      try {
        await ring.weila_playRing(WL_ConfigID.WL_RES_RING_START_PLAY_ID)
        log.info('播放铃声成功')
      } catch {}

      if (input.family === 'history' && audio.isPlayerStarted(input.playerType)) {
        return
      }

      const startRet = await audio.startPlay(input.playerType)
      log.info('播放器开始:', startRet)

      if (!isPlaybackFamilyActive(input.family)) {
        await audio.stopPlay(input.playerType).catch(() => {})
        await audio.closePlayer(input.playerType).catch(() => {})

        return
      }

      const item = playbackItem(input.family)

      if (!item) return

      if (input.family === 'realtime') {
        item.msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ

        if (item.shouldSave) {
          void WeilaDB.getInstance()
            .putMsgData(item.msgData)
            .then((value) => {
              log.info('更新消息结果', value)
            })
        }
      }

      onPlayInd(item, input.playerType, WL_PttAudioPlayState.PTT_AUDIO_PLAYING_START)

      await delay(PLAY_DELAY)

      if (!isPlaybackFamilyActive(input.family)) {
        await audio.stopPlay(input.playerType).catch(() => {})
        await audio.closePlayer(input.playerType).catch(() => {})

        return
      }

      const feedItem = playbackItem(input.family)

      if (feedItem) {
        feedAudioPayload(feedItem, input.playerType)
      }
    } catch (reason) {
      log.error('启动播放失败:', reason)

      throw reason
    }
  }

  async function startTalking(): Promise<boolean> {
    await audio.openRecorder(16000, 20000)

    if (!service.getSnapshot().matches('startTalk')) {
      await audio.closeRecorder().catch(() => {})

      return false
    }

    try {
      await ring.weila_playRing(WL_ConfigID.WL_RES_RING_START_RECORD_ID)
    } catch {
      log.error('播放铃声失败')
    }

    if (!service.getSnapshot().matches('startTalk')) {
      await audio.closeRecorder().catch(() => {})

      return false
    }

    try {
      await audio.startRecord()
    } catch (_e) {
      await audio.closeRecorder().catch(() => {})

      return Promise.reject(_e)
    }

    if (!service.getSnapshot().matches('startTalk')) {
      await audio.stopRecord().catch(() => {})
      await audio.closeRecorder().catch(() => {})

      return false
    }

    return true
  }

  async function stopTalk(talk: PttTalkBurst | null): Promise<boolean> {
    if (talk?.frameBuffer && !talk.stopByErr && talk.curMarker !== null) {
      flushTalkBurst(talk)
    }

    try {
      await audio.stopRecord()
    } finally {
      try {
        await ring.weila_playRing(WL_ConfigID.WL_RES_RING_STOP_RECORD_ID)
      } catch (_e) {
        log.error('播放结束铣声错误', _e)
      }

      await audio.closeRecorder()
    }

    return true
  }

  async function checkPttPlayingList(): Promise<WL_PttAudioItem> {
    return getNextPlayingItem()
  }

  function onPlayHistoryItemFinish({ context, event }: PttActionArgs) {
    if (context.historyPttPlayItems?.length) {
      context.historyPttPlayItems.shift()
    }

    void ring.weila_playRing(WL_ConfigID.WL_RES_RING_STOP_PLAY_ID).finally(() => {
      service.send({ type: fsmEvents.FSM_PTT_CHECK_RESOURCE_EVT })
      onPlayInd(
        event.type === 'FSM_PLAY_NEXT_PTT_ITEM_EVT' ? event.data : undefined,
        WLPlayerType.WL_PTT_HISTORY_PLAYER,
        WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END,
      )
    })
  }

  async function checkHistoryList(): Promise<WL_PttAudioItem> {
    const context = pttContext()

    if (context.historyPttPlayItems?.length) {
      return context.historyPttPlayItems[0]
    }

    return Promise.reject(new Error('历史音频数据播放完毕'))
  }

  function emitBurstPacket({ context }: PttActionArgs) {
    const talk = context.talk

    if (!talk?.frameBuffer || talk.curMarker === null) return

    const frames = talk.frameBuffer.slice(0, FRAME_COUNT)

    talk.frameBuffer.splice(0, FRAME_COUNT)
    packTalkFrames(talk, frames, false)
  }

  function flushTalkBurst(talk: PttTalkBurst): void {
    const frames = talk.frameBuffer!

    while (frames.length >= FRAME_COUNT) {
      const packetFrames = frames.slice(0, FRAME_COUNT)

      frames.splice(0, FRAME_COUNT)
      packTalkFrames(talk, packetFrames, false)
    }

    packTalkFrames(talk, frames.length > 0 ? frames : [], true)
  }

  function packTalkFrames(talk: PttTalkBurst, frames: Uint8Array[], lastPacket: boolean): void {
    const { packet, nextState } = packPttPacket(
      frames,
      { curMarker: talk.curMarker!, seqOfPackage: talk.seqOfPackage, seq: pttSeq },
      lastPacket,
    )

    talk.seqOfPackage = nextState.seqOfPackage
    talk.curMarker = nextState.curMarker
    listener.onRecordPttPacketInd(packet)
  }

  function stopAndPlayNext({ context }: PttActionArgs) {
    const playType = context.activePlayerType!
    void audio.stopPlay(playType).finally(() => {
      service.send({ type: fsmEvents.FSM_PTT_CHECK_RESOURCE_EVT })
    })
  }

  function onPausePlay() {
    log.info('onPausePlay')

    audio.pausePlay(WLPlayerType.WL_PTT_SINGLE_PLAYER).catch((reason) => {
      log.error('暂停播放失败:', reason)
    })
  }

  function onResumePlay() {
    log.info('onResumePlay')

    audio.resumePlay(WLPlayerType.WL_PTT_SINGLE_PLAYER).catch((reason) => {
      log.error('恢复播放失败:', reason)
    })
  }

  function stopPlay({ context }: PttActionArgs) {
    const playType = context.activePlayerType!
    log.info('stopPlay playType:', playType)

    onPlayInd(null, playType, WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END)
  }

  async function finishStopPlayback(input: { playerType: WLPlayerType | null }): Promise<void> {
    const playerType = input.playerType

    if (playerType === null) return

    try {
      await audio.stopPlay(playerType)
    } catch (reason) {
      log.error('停止播放失败:', reason)
    }

    try {
      await audio.closePlayer(playerType)
    } catch (reason) {
      log.error('关闭播放器失败:', reason)
    }
  }

  function feedAudioPayload(audioItem: WL_PttAudioItem, playerType: WLPlayerType): boolean {
    log.info(
      '喂播放器:%d 数据:',
      playerType,
      audioItem.playIndex,
      audioItem.payloadList.length,
      audioItem.isCompleted,
    )

    if (audioItem && audioItem.playIndex < audioItem.payloadList.length) {
      const opusData = audioItem.payloadList[audioItem.playIndex++]
      const opusRawDataList = getOpusDataListFromPttData(opusData.data)
      audio.putPlayerOpusData(playerType, opusRawDataList)

      onPlayInd(audioItem, playerType, WL_PttAudioPlayState.PTT_AUDIO_PLAYING)
    }

    if (audioItem.playIndex === audioItem.payloadList.length && audioItem.isCompleted) {
      audio.putPlayerOpusData(playerType, null)

      return true
    } else if (audioItem.payloadList.length > audioItem.playIndex) {
      service.send({ type: fsmEvents.FSM_FEED_PTT_PAYLOAD_EVT, data: audioItem })

      return true
    }

    service.send({ type: fsmEvents.FSM_PTT_OUT_OF_PAYLOAD_EVT })

    return false
  }

  function onAudioMessage(event: WLAudioEvent, _data: WL_AudioEventPayload): void {
    switch (event) {
      case WLAudioEvent.WL_AUDIO_FINISH_PLAY_IND:
        {
          log.info('播放完毕...')
          service.send({ type: fsmEvents.FSM_PTT_ITEM_PLAY_END_EVT })
        }

        break
    }
  }

  async function getNextPlayingItem(
    context: PttFsmContext = pttContext(),
  ): Promise<WL_PttAudioItem> {
    log.info('getNextPlayingItem', context.playingAudioList.length)

    if (context.playingAudioList.length) {
      let result = false

      while (context.playingAudioList.length) {
        const audioItem = context.playingAudioMap.get(context.playingAudioList[0])

        log.info('getNextPlayingItem 1', context.playingAudioList, context.playingAudioMap)

        if (audioItem) {
          result = await canAudioMsgDataPlay(audioItem.msgData)

          if (result) {
            audioItem.msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ

            if (audioItem.shouldSave) {
              void WeilaDB.getInstance()
                .putMsgData(audioItem.msgData)
                .then((_value) => {
                  log.info('更新成功:', audioItem.msgData)
                })
            }

            break
          } else {
            context.playingAudioMap.delete(context.playingAudioList[0])
            context.playingAudioList.shift()
            log.info('getNextPlayingItem 2', context.playingAudioList, context.playingAudioMap)

            if (!audioItem.isCompleted) {
              context.waitingAudioMap.set(audioItem.id, audioItem)
            }
          }
        } else {
          context.playingAudioList.shift()
        }
      }

      if (result) {
        const nextItem = context.playingAudioMap.get(context.playingAudioList[0])

        if (nextItem) return nextItem
      }
    }

    return Promise.reject(new Error('没有其他数据了'))
  }

  async function notifyPttDataReady(context: PttFsmContext = pttContext()): Promise<void> {
    log.info('当前的状态:', service.getSnapshot().value, service.getSnapshot().historyValue)

    if (
      service.getSnapshot().matches('idle') ||
      service.getSnapshot().matches('realtimePlaying.waitPayload')
    ) {
      log.info('当前播放数据:', context.playingAudioList.length)

      try {
        let audioItem = null

        if (context.streamPttPlayItem) {
          audioItem = context.streamPttPlayItem
        } else {
          audioItem = await getNextPlayingItem(context)
        }

        if (service.getSnapshot().matches('idle')) {
          service.send({ type: fsmEvents.FSM_PLAY_REALTIME_EVT, data: audioItem })
        } else {
          service.send({ type: fsmEvents.FSM_FEED_PTT_PAYLOAD_EVT, data: audioItem })
        }
      } catch (e) {
        log.error('获取数据异常:', e)
      }
    }
  }

  function putAudioMsgData(msgData: WL_IDbMsgData, shouldSave: boolean) {
    const context = pttContext()

    if (msgData.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE) {
      const msgAudioData = msgData.audioData

      if (!msgAudioData) return

      const audioItem: WL_PttAudioItem = {
        id: msgData.combo_id,
        playerType: WLPlayerType.WL_PTT_STREAM_PLAYER,
        isCompleted: true,
        msgData,
        priority: getAudioMsgDataPriority(msgData),
        playIndex: 0,
        recvWaitTimerId: null,
        shouldSave,
        payloadList: [],
      }

      if (msgAudioData.data) {
        audioItem.payloadList = decompositionAudioData(msgAudioData.data)
        context.playingAudioMap.set(audioItem.id, audioItem)
        context.playingAudioList.push(audioItem.id)
        notifyPttDataReady(context).catch((reason) => {
          log.error('播放异常:', reason)
        })
      } else if (msgAudioData.audioUrl && msgAudioData.audioUrl.length > 0) {
        const newUrl = msgAudioData.audioUrl
        fetchWithTimeout(newUrl, { method: 'GET', mode: 'cors' }, 5000)
          .then(async (result) => {
            if (result.ok) {
              try {
                const data = await result.arrayBuffer()
                const audioRaw = new Uint8Array(data.slice(10))

                const audioData: WL_IDbAudioData = {
                  data: audioRaw,
                  frameCount: calculateOpusDataFrame(audioRaw),
                }

                audioItem.payloadList = decompositionAudioData(audioRaw)

                msgAudioData.audioUrl = undefined
                msgAudioData.data = audioRaw
                msgAudioData.frameCount = audioData.frameCount

                context.playingAudioMap.set(audioItem.id, audioItem)
                context.playingAudioList.push(audioItem.id)
                notifyPttDataReady(context).catch((reason) => {
                  log.error('播放异常:', reason)
                })
              } catch (e) {
                log.error('获取语音数据出错', e)
              }
            }
          })
          .catch((reason) => {
            log.error('获取数据异常', reason)
          })
      }
    }
  }

  async function putPttMsgData(msgData: WL_PttMsgData): Promise<WL_PttMsgDataResult> {
    log.info('消息类型:', msgData.msgType)

    const context = pttContext()

    const setAudioMsgWaitTimer = (audioItem: WL_PttAudioItem) => {
      audioItem.recvWaitTimerId = setTimeout(async () => {
        audioItem.isCompleted = true
        audioItem.msgData.pttData = undefined
        rememberCompletedAudio(audioItem.id, audioItem.msgData)

        try {
          await WeilaDB.getInstance().putMsgData(audioItem.msgData)
          log.info('超时保存消息成功')
        } catch (e) {
          log.error('超时保存消息失败', e)
        }

        context.waitingAudioMap.delete(audioItem.id)
      }, 30000)
    }

    const pttData = msgData.pttData
    const id = getPttAudioItemId(msgData)
    const recentMsgData = context.recentCompletedAudioMap.get(id)

    if (recentMsgData && !context.waitingAudioMap.has(id) && !context.playingAudioMap.has(id)) {
      return {
        msgData: recentMsgData,
        isNewAudioItem: false,
      }
    }

    if (context.waitingAudioMap.has(id)) {
      log.info('等待队列拥有消息:', id)
      const audioItem: WL_PttAudioItem = context.waitingAudioMap.get(id)!
      audioItem.msgData.msgId = Math.max(audioItem.msgData.msgId || 0, msgData.msgId || 0)
      audioItem.msgData.created = Math.max(audioItem.msgData.created || 0, msgData.created || 0)

      if (audioItem.recvWaitTimerId) {
        clearTimeout(audioItem.recvWaitTimerId)
        audioItem.recvWaitTimerId = null
      }

      fillPttAudioData(audioItem, msgData)
      audioItem.isCompleted = pttData.mark === 0x02 || pttData.mark === 0x03
      log.info('消息是完整的？', audioItem.isCompleted, pttData.mark)

      if (audioItem.isCompleted) {
        audioItem.msgData.pttData = undefined
        context.waitingAudioMap.delete(id)
        rememberCompletedAudio(id, audioItem.msgData)
      } else {
        log.info('设置消息超时时间')
        setAudioMsgWaitTimer(audioItem)
      }

      try {
        audioItem.msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_NEW
        await WeilaDB.getInstance().putMsgData(audioItem.msgData)
        log.info('保存音频消息成功')
      } catch (e) {
        log.error('保存音频消息异常:', e)
      }

      return {
        msgData: audioItem.msgData,
        isNewAudioItem: false,
      }
    }

    log.info('消息不在等待队列中', id)
    const existingItem = context.playingAudioMap.get(id)
    const payload: WL_PttPayload = { data: pttData.data, frameCount: pttData.frameCount }
    let audioItem: WL_PttAudioItem
    let isNewAudioItem = false

    log.info('处理音频消息:', context.playingAudioList, context.playingAudioMap)

    if (existingItem) {
      log.info('消息在播放队列中', id)
      audioItem = existingItem
      audioItem.msgData.msgId = Math.max(audioItem.msgData.msgId || 0, msgData.msgId || 0)
      audioItem.msgData.created = Math.max(audioItem.msgData.created || 0, msgData.created || 0)

      if (audioItem.recvWaitTimerId) {
        clearTimeout(audioItem.recvWaitTimerId)
        audioItem.recvWaitTimerId = null
      }

      fillPttAudioData(audioItem, msgData)
      audioItem.isCompleted = pttData.mark === 0x02 || pttData.mark === 0x03
    } else {
      log.info('消息不在播放队列中', id)
      context.playingAudioList.push(id)
      isNewAudioItem = true
      audioItem = {
        playerType: WLPlayerType.WL_PTT_STREAM_PLAYER,
        shouldSave: true,
        msgData: toLiveAudioMsgData(msgData),
        id,
        priority: getAudioMsgDataPriority(msgData),
        payloadList: [],
        playIndex: 0,
        isCompleted: pttData.mark === 0x02 || pttData.mark === 0x03,
        recvWaitTimerId: null,
      }
      audioItem.msgData.combo_id = id
      audioItem.msgData.status = WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_NEW
      fillPttAudioData(audioItem, msgData)
    }

    if (audioItem.shouldSave) {
      try {
        await WeilaDB.getInstance().putMsgData(audioItem.msgData)
        log.info('保存音频消息成功')
      } catch (e) {
        log.error('保存音频消息异常:', e)
      }
    }

    audioItem.payloadList.push(payload)

    if (audioItem.isCompleted) {
      log.info('音频消息是完整的')
      audioItem.msgData.pttData = undefined
      rememberCompletedAudio(id, audioItem.msgData)
    } else {
      log.info('音频消息是不完整的')
      setAudioMsgWaitTimer(audioItem)
    }

    context.playingAudioMap.set(id, audioItem)
    log.info('通知播放')
    notifyPttDataReady(context).catch((reason) => {
      log.error('播放异常', reason)
    })

    return {
      msgData: audioItem.msgData,
      isNewAudioItem,
    }
  }

  async function initAudio(): Promise<boolean> {
    return audio.init()
  }

  async function playSingle(msgData: WL_IDbMsgData): Promise<boolean> {
    if (msgData && msgData.msgType !== WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE) {
      return false
    }

    await initAudio()

    const audioData = msgData.audioData

    if (!audioData?.data) return false

    const audioItem: WL_PttAudioItem = {
      msgData,
      id: msgData.combo_id,
      playerType: WLPlayerType.WL_PTT_SINGLE_PLAYER,
      playIndex: 0,
      payloadList: decompositionAudioData(audioData.data),
      isCompleted: true,
      priority: 0,
      recvWaitTimerId: null,
      shouldSave: false,
    }

    service.send({ type: fsmEvents.FSM_PLAY_SINGLE_EVT, data: audioItem })

    return true
  }

  async function playHistory(msgDatas: WL_IDbMsgData[]): Promise<boolean> {
    if (msgDatas.length === 0) {
      return false
    }

    await initAudio()

    const audioItems: WL_PttAudioItem[] = []
    msgDatas.forEach((value) => {
      if (value.msgType === WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE) {
        const audioData = value.audioData

        if (!audioData?.data) return

        const audioItem: WL_PttAudioItem = {
          msgData: value,
          id: value.combo_id,
          playerType: WLPlayerType.WL_PTT_HISTORY_PLAYER,
          playIndex: 0,
          payloadList: decompositionAudioData(audioData.data),
          isCompleted: true,
          priority: 0,
          recvWaitTimerId: null,
          shouldSave: false,
        }

        audioItems.push(audioItem)
      }
    })

    service.send({ type: fsmEvents.FSM_PLAY_HISTORY_EVT, data: audioItems })

    return true
  }

  async function requestTalk(): Promise<boolean> {
    await initAudio()

    return new Promise<boolean>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('请求对讲超时')), 30_000)

      const callback = {
        resolve: (value: boolean) => {
          clearTimeout(timer)
          resolve(value)
        },
        reject: (error: Error) => {
          clearTimeout(timer)
          reject(error)
        },
      }

      service.send({
        type: fsmEvents.FSM_REQ_TALK_EVT,
        data: { callback, stopByErr: false },
      })
    })
  }

  async function releaseTalkByError(): Promise<boolean> {
    service.send({ type: fsmEvents.FSM_REL_TALK_EVT, data: { stopByErr: true } })

    return true
  }

  async function releaseTalk(): Promise<boolean> {
    service.send({ type: fsmEvents.FSM_REL_TALK_EVT, data: { stopByErr: false } })

    await waitForIdle(20_000)

    return true
  }

  function stopPlayAudio() {
    service.send({ type: fsmEvents.FSM_STOP_EVT })
  }

  function waitForIdle(timeoutMs = 5000): Promise<void> {
    if (service.getSnapshot().matches('idle')) {
      return Promise.resolve()
    }

    return new Promise<void>((resolve, reject) => {
      const finish = (settled: () => void) => {
        clearTimeout(timer)
        subscription.unsubscribe()
        settled()
      }

      const timer = setTimeout(() => {
        finish(() => reject(new Error('stopPlayAudio timeout')))
      }, timeoutMs)

      const subscription = service.subscribe((state) => {
        if (state.matches('idle')) {
          finish(resolve)
        }
      })
    })
  }

  function playNext() {
    service.send({ type: fsmEvents.FSM_STOP_AND_PLAY_NEXT_EVT })
  }

  function pausePlayAudio() {
    service.send({ type: fsmEvents.FSM_PAUSE_PLAY_EVT })
  }

  function resumePlayAudio() {
    service.send({ type: fsmEvents.FSM_RESUME_PLAY_EVT })
  }

  async function getPlayProgressMs(): Promise<number> {
    return audio.getPlayerPlayedMs(WLPlayerType.WL_PTT_SINGLE_PLAYER)
  }

  function isIdle(): boolean {
    return service.getSnapshot().matches('idle')
  }

  function nextSeq(): number {
    pttSeq += 1

    return pttSeq
  }

  function peekSeq(): number {
    return pttSeq
  }

  return {
    service,
    initAudio,
    playSingle,
    playHistory,
    requestTalk,
    releaseTalkByError,
    releaseTalk,
    stopPlayAudio,
    waitForIdle,
    playNext,
    pausePlayAudio,
    resumePlayAudio,
    getPlayProgressMs,
    putAudioMsgData,
    putPttMsgData,
    isIdle,
    nextSeq,
    peekSeq,
  }
}
