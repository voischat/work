import type {
  WeilaCore,
  WL_AudioMsgData,
  WL_ExtEventCallback,
  WL_IDbMsgData,
  WL_IDbPttData,
} from '@vois/weila-sdk-core'
import {
  WL_ExtEventID,
  WL_IDbMsgDataStatus,
  WL_IDbMsgDataType,
  WL_PttAudioPlaySource,
  WL_PttAudioPlayState,
} from '@vois/weila-sdk-core'
import { effectScope, nextTick, shallowRef } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useWeilaAudioPlayback } from './useWeilaAudioPlayback'

type PlaybackCore = Pick<
  WeilaCore,
  | 'weila_getSinglePlayProgress'
  | 'weila_offEvent'
  | 'weila_onEvent'
  | 'weila_pauseSingle'
  | 'weila_playSingle'
  | 'weila_resumeSingle'
  | 'weila_stopSingle'
>

class TestCore implements PlaybackCore {
  public handlers: WL_ExtEventCallback[] = []

  public weila_onEvent = vi.fn((handler: WL_ExtEventCallback) => {
    this.handlers.push(handler)
  })

  public weila_offEvent = vi.fn((handler: WL_ExtEventCallback) => {
    this.handlers = this.handlers.filter((registered) => registered !== handler)
  })

  public weila_playSingle = vi.fn((_msgData: WL_IDbMsgData) => Promise.resolve(true))

  public weila_stopSingle = vi.fn(() => Promise.resolve())

  public weila_pauseSingle = vi.fn(() => undefined)

  public weila_resumeSingle = vi.fn(() => undefined)

  public weila_getSinglePlayProgress = vi.fn(() => Promise.resolve(0))
}

interface MountOptions {
  onRealtimePttFinished?: () => unknown
}

function makePttData(): WL_IDbPttData {
  return {
    seq: 1,
    seqInPackage: 0,
    sourceType: 0,
    frameCount: 3,
    mark: 1,
    data: new Uint8Array([1, 2]),
  }
}

function makeAudioMessage(comboId: string): WL_AudioMsgData {
  return {
    combo_id: comboId,
    senderId: 7,
    sessionId: '1',
    sessionType: 1,
    msgId: 9,
    created: 9,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
    audioData: { frameCount: 4, audioUrl: 'https://cdn.example.test/a.mp3' },
  }
}

function makeAudioPttMessage(comboId: string): WL_AudioMsgData {
  return {
    combo_id: comboId,
    senderId: 7,
    sessionId: '1',
    sessionType: 1,
    msgId: 9,
    created: 9,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_AUDIO_TYPE,
    audioData: { frameCount: 4, audioUrl: 'https://cdn.example.test/a.mp3' },
    pttData: makePttData(),
  }
}

function makePttMessage(comboId: string): WL_IDbMsgData {
  return {
    combo_id: comboId,
    senderId: 7,
    sessionId: '1',
    sessionType: 1,
    msgId: 9,
    created: 9,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_PTT_TYPE,
    pttData: makePttData(),
  }
}

function makeTextMessage(comboId: string): WL_IDbMsgData {
  return {
    combo_id: comboId,
    senderId: 7,
    sessionId: '1',
    sessionType: 1,
    msgId: 9,
    created: 9,
    autoReply: 0,
    status: WL_IDbMsgDataStatus.WL_DB_MSG_DATA_STATUS_READ,
    msgType: WL_IDbMsgDataType.WL_DB_MSG_DATA_TEXT_TYPE,
    textData: 'hello',
  }
}

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((res) => {
    resolve = res
  })

  return { promise, resolve }
}

function mountPlayback(core: PlaybackCore, options: MountOptions = {}) {
  const coreRef = shallowRef<PlaybackCore | null>(core)
  const scope = effectScope()
  let playback!: ReturnType<typeof useWeilaAudioPlayback>

  scope.run(() => {
    playback = useWeilaAudioPlayback({
      getCore: () => coreRef.value,
      onRealtimePttFinished: options.onRealtimePttFinished,
    })
  })

  return { playback, scope, coreRef }
}

function emitPttPlayInd(
  core: TestCore,
  ind: {
    msgData: WL_IDbMsgData | null
    source: WL_PttAudioPlaySource
    state: WL_PttAudioPlayState
  },
) {
  const handler = core.handlers[0]
  expect(handler).toBeDefined()
  handler(WL_ExtEventID.WL_EXT_PTT_PLAY_IND, {
    msgData: ind.msgData,
    indData: { source: ind.source, state: ind.state },
  })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('useWeilaAudioPlayback play', () => {
  it('ignores a play request for a non-audio message', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)

    await playback.play(makeTextMessage('1_1_1'))

    expect(core.weila_stopSingle).not.toHaveBeenCalled()
    expect(core.weila_playSingle).not.toHaveBeenCalled()
    expect(playback.playingAudioId.value).toBeNull()
    scope.stop()
  })

  it('waits for the stop of the current audio before starting the next one', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)

    await playback.play(makeAudioMessage('1_1_9'))

    const stopPending = deferred()
    core.weila_stopSingle.mockImplementation(() => stopPending.promise)
    const playPromise = playback.play(makeAudioMessage('1_1_10'))

    expect(core.weila_playSingle).toHaveBeenCalledTimes(1)

    stopPending.resolve()
    await playPromise

    expect(core.weila_playSingle).toHaveBeenCalledTimes(2)
    expect(playback.playingAudioId.value).toBe('1_1_10')
    scope.stop()
  })

  it('writes the played audio data back onto the message for the bubble', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')
    const originalAudioData = msg.audioData

    await playback.play(msg)

    expect(msg.audioData).not.toBe(originalAudioData)
    expect(msg.audioData).toEqual({ frameCount: 4, audioUrl: 'https://cdn.example.test/a.mp3' })
    expect(playback.playingAudioId.value).toBe('1_1_9')
    scope.stop()
  })

  it('does not mark the message playing when the core refuses to play', async () => {
    const core = new TestCore()
    core.weila_playSingle.mockResolvedValue(false)
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')

    await playback.play(msg)

    expect(core.weila_playSingle).toHaveBeenCalledTimes(1)
    expect(playback.playingAudioId.value).toBeNull()
    scope.stop()
  })

  it('swallows a play failure and leaves nothing marked playing', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    const core = new TestCore()
    core.weila_playSingle.mockRejectedValue(new Error('play failed'))
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')

    await expect(playback.play(msg)).resolves.toBeUndefined()

    expect(playback.playingAudioId.value).toBeNull()
    expect(logged).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('resumes a paused audio instead of restarting it', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')

    await playback.play(msg)
    playback.pause(msg)
    await playback.play(msg)

    expect(playback.pausedAudioId.value).toBeNull()
    expect(playback.playingAudioId.value).toBe('1_1_9')
    expect(core.weila_resumeSingle).toHaveBeenCalledTimes(1)
    expect(core.weila_stopSingle).toHaveBeenCalledTimes(1)
    expect(core.weila_playSingle).toHaveBeenCalledTimes(1)
    scope.stop()
  })
})

describe('useWeilaAudioPlayback pause', () => {
  it('pauses the playing audio and remembers which one is paused', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')

    await playback.play(msg)
    playback.pause(msg)

    expect(playback.pausedAudioId.value).toBe('1_1_9')
    expect(playback.playingAudioId.value).toBe('1_1_9')
    expect(core.weila_pauseSingle).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('ignores a pause request for an audio that is not playing', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)

    await playback.play(makeAudioMessage('1_1_9'))
    playback.pause(makeAudioMessage('1_1_10'))

    expect(playback.pausedAudioId.value).toBeNull()
    expect(core.weila_pauseSingle).not.toHaveBeenCalled()
    scope.stop()
  })
})

describe('useWeilaAudioPlayback progress polling', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('polls the single play progress every 250ms while an audio plays', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')

    await playback.play(msg)
    await nextTick()

    expect(playback.playingAudioId.value).toBe('1_1_9')
    expect(playback.playProgressMs.value).toBe(0)

    core.weila_getSinglePlayProgress.mockResolvedValue(1500)
    await vi.advanceTimersByTimeAsync(250)
    expect(playback.playProgressMs.value).toBe(1500)

    core.weila_getSinglePlayProgress.mockResolvedValue(3000)
    await vi.advanceTimersByTimeAsync(250)
    expect(playback.playProgressMs.value).toBe(3000)
    expect(core.weila_getSinglePlayProgress).toHaveBeenCalledTimes(2)

    scope.stop()
  })

  it('stops the progress polling and clears the value when playback ends', async () => {
    const core = new TestCore()
    const onRealtimePttFinished = vi.fn(() => undefined)
    const { playback, scope } = mountPlayback(core, { onRealtimePttFinished })
    const msg = makeAudioMessage('1_1_9')

    await playback.play(msg)
    await nextTick()
    await vi.advanceTimersByTimeAsync(250)
    expect(core.weila_getSinglePlayProgress).toHaveBeenCalledTimes(1)

    emitPttPlayInd(core, {
      msgData: null,
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_SINGLE,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END,
    })
    await nextTick()

    expect(playback.playingAudioId.value).toBeNull()
    expect(playback.pausedAudioId.value).toBeNull()
    expect(playback.playProgressMs.value).toBeNull()
    expect(onRealtimePttFinished).not.toHaveBeenCalled()

    await vi.advanceTimersByTimeAsync(1000)
    expect(core.weila_getSinglePlayProgress).toHaveBeenCalledTimes(1)

    scope.stop()
  })

  it('keeps polling after a failed progress read', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')

    core.weila_getSinglePlayProgress.mockRejectedValueOnce(new Error('progress failed'))
    await playback.play(msg)
    await nextTick()

    await vi.advanceTimersByTimeAsync(250)
    expect(playback.playProgressMs.value).toBe(0)

    core.weila_getSinglePlayProgress.mockResolvedValue(900)
    await vi.advanceTimersByTimeAsync(250)
    expect(playback.playProgressMs.value).toBe(900)

    scope.stop()
  })

  it('stops progress polling when the scope is disposed', async () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')

    await playback.play(msg)
    await nextTick()
    await vi.advanceTimersByTimeAsync(250)
    expect(core.weila_getSinglePlayProgress).toHaveBeenCalledTimes(1)

    scope.stop()
    await vi.advanceTimersByTimeAsync(1000)
    expect(core.weila_getSinglePlayProgress).toHaveBeenCalledTimes(1)
  })
})

describe('useWeilaAudioPlayback realtime ptt announcements', () => {
  it('tracks a stream announcement while it plays', () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)
    const msg = makeAudioMessage('1_1_9')

    emitPttPlayInd(core, {
      msgData: msg,
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING_START,
    })

    expect(playback.realtimePttMessage.value?.combo_id).toBe('1_1_9')
    expect(playback.realtimePttPlaying.value).toBe(true)
    expect(playback.isRealtimePttMessage(msg)).toBe(true)
    scope.stop()
  })

  it('marks a playing stream announcement as paused when its state is not an end', () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)

    emitPttPlayInd(core, {
      msgData: makeAudioMessage('1_1_9'),
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING,
    })
    expect(playback.realtimePttPlaying.value).toBe(true)

    emitPttPlayInd(core, {
      msgData: makeAudioMessage('1_1_9'),
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END,
    })

    expect(playback.realtimePttPlaying.value).toBe(false)
    scope.stop()
  })

  it('classifies ptt-shaped messages as realtime without any event', () => {
    const core = new TestCore()
    const { playback, scope } = mountPlayback(core)

    expect(playback.isRealtimePttMessage(makePttMessage('1_1_11'))).toBe(true)
    expect(playback.isRealtimePttMessage(makeAudioPttMessage('1_1_12'))).toBe(true)
    expect(playback.isRealtimePttMessage(makeAudioMessage('1_1_9'))).toBe(false)
    expect(playback.isRealtimePttMessage(makeTextMessage('1_1_1'))).toBe(false)
    expect(playback.isRealtimePttMessage(undefined)).toBe(false)
    scope.stop()
  })

  it('stops the announcement and notifies the consumer when the stream ends', async () => {
    const core = new TestCore()
    const onRealtimePttFinished = vi.fn(async () => undefined)
    const { playback, scope } = mountPlayback(core, { onRealtimePttFinished })
    const msg = makeAudioMessage('1_1_9')

    emitPttPlayInd(core, {
      msgData: msg,
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING,
    })
    expect(playback.realtimePttPlaying.value).toBe(true)

    emitPttPlayInd(core, {
      msgData: null,
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END,
    })

    expect(playback.realtimePttPlaying.value).toBe(false)
    expect(playback.realtimePttMessage.value?.combo_id).toBe('1_1_9')
    expect(onRealtimePttFinished).toHaveBeenCalledTimes(1)
    expect(playback.playingAudioId.value).toBeNull()
    expect(playback.playProgressMs.value).toBeNull()

    await vi.waitFor(() => expect(playback.realtimePttMessage.value).toBeNull())

    expect(playback.isRealtimePttMessage(msg)).toBe(false)
    scope.stop()
  })

  it('keeps a newer announcement that arrives while the previous one is finishing', async () => {
    const core = new TestCore()
    let releaseFinish!: () => void
    const onRealtimePttFinished = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          releaseFinish = resolve
        }),
    )
    const { playback, scope } = mountPlayback(core, { onRealtimePttFinished })
    const first = makeAudioMessage('1_1_9')
    const second = makeAudioMessage('1_1_10')

    emitPttPlayInd(core, {
      msgData: first,
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING_START,
    })
    emitPttPlayInd(core, {
      msgData: null,
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING_END,
    })

    expect(onRealtimePttFinished).toHaveBeenCalledTimes(1)
    expect(playback.realtimePttMessage.value?.combo_id).toBe('1_1_9')

    emitPttPlayInd(core, {
      msgData: second,
      source: WL_PttAudioPlaySource.PTT_AUDIO_SRC_STREAM,
      state: WL_PttAudioPlayState.PTT_AUDIO_PLAYING_START,
    })

    expect(playback.realtimePttMessage.value?.combo_id).toBe('1_1_10')
    expect(playback.isRealtimePttMessage(first)).toBe(true)
    expect(playback.isRealtimePttMessage(second)).toBe(true)

    releaseFinish()
    await vi.waitFor(() => expect(playback.isRealtimePttMessage(first)).toBe(false))

    expect(playback.realtimePttMessage.value?.combo_id).toBe('1_1_10')
    expect(playback.isRealtimePttMessage(second)).toBe(true)
    scope.stop()
  })
})

describe('useWeilaAudioPlayback core subscription', () => {
  it('registers one handler on mount and moves it to the replacement core', async () => {
    const first = new TestCore()
    const { scope, coreRef } = mountPlayback(first)

    expect(first.handlers).toHaveLength(1)
    const handler = first.handlers[0]

    const second = new TestCore()
    coreRef.value = second
    await nextTick()

    expect(first.handlers).toHaveLength(0)
    expect(second.handlers).toHaveLength(1)
    expect(second.handlers[0]).toBe(handler)
    scope.stop()
  })

  it('unbinds the handler when the core goes away', async () => {
    const first = new TestCore()
    const { scope, coreRef } = mountPlayback(first)

    expect(first.handlers).toHaveLength(1)

    coreRef.value = null
    await nextTick()

    expect(first.handlers).toHaveLength(0)
    scope.stop()
  })
})
