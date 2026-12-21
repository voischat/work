import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { WLConfig } from '@vois/weila-sdk-runtime/main/config'
import { WLAudio } from './audio-manager'
import { WLAudioPlayerEvent, WLPlayerType } from '@vois/weila-sdk-runtime/audio/audio-data'
import { FakeAudioContext, FakeAudioWorkletNode, fakeStream, stubAudioGlobals } from './audio-fakes'

describe('wlaudio worklet message port', () => {
  beforeEach(() => {
    stubAudioGlobals()
    FakeAudioWorkletNode.instances.length = 0
    vi.spyOn(WLConfig, 'getConfigData').mockResolvedValue({
      resource_data: new Uint8Array([0x00, 0x61, 0x73, 0x6d]),
      version: 1,
      latestTime: 0,
    })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('starts the player port so the open response reaches the SDK', async () => {
    const audio = new WLAudio()

    await audio.init()

    await expect(audio.openPlayer(WLPlayerType.WL_PTT_SINGLE_PLAYER, 16000)).resolves.toBe(true)
  }, 7000)

  it('keeps concurrent player responses separate', async () => {
    const audio = new WLAudio()

    await audio.init()

    await expect(
      Promise.all([
        audio.openPlayer(WLPlayerType.WL_PTT_SINGLE_PLAYER, 16000),
        audio.openPlayer(WLPlayerType.WL_PTT_STREAM_PLAYER, 16000),
      ]),
    ).resolves.toEqual([true, true])
  }, 7000)

  it('resumes a suspended context instead of reporting it ready', async () => {
    const audio = new WLAudio()

    await audio.init()

    const context = FakeAudioContext.instances.at(-1)

    if (!context) throw new Error('audio context was not created')

    context.state = 'suspended'

    await expect(audio.init()).resolves.toBe(true)
    expect(context.resume).toHaveBeenCalled()
  }, 7000)

  it('restores the settled player state after a start request times out', async () => {
    const audio = new WLAudio()

    await audio.init()

    const playerType = WLPlayerType.WL_PTT_SINGLE_PLAYER

    await expect(audio.openPlayer(playerType, 16000)).resolves.toBe(true)

    const node = FakeAudioWorkletNode.instances.find(
      (candidate) => candidate.port.playerType === playerType && !candidate.port.isRecorder,
    )

    if (!node) throw new Error('player node was not created')

    vi.useFakeTimers()
    node.port.mute = true

    const firstStart = audio.startPlay(playerType)
    const firstOutcome = expect(firstStart).rejects.toThrow('请求超时')

    await vi.advanceTimersByTimeAsync(5000)
    await firstOutcome

    node.port.mute = false

    await expect(audio.startPlay(playerType)).resolves.toBe(true)
  }, 10_000)

  it('ignores a player response that arrives after its request timed out', async () => {
    const audio = new WLAudio()

    await audio.init()

    const playerType = WLPlayerType.WL_PTT_SINGLE_PLAYER

    await expect(audio.openPlayer(playerType, 16000)).resolves.toBe(true)

    const node = FakeAudioWorkletNode.instances.find(
      (candidate) => candidate.port.playerType === playerType && !candidate.port.isRecorder,
    )

    if (!node) throw new Error('player node was not created')

    vi.useFakeTimers()
    node.port.mute = true

    const start = audio.startPlay(playerType)
    const outcome = expect(start).rejects.toThrow('请求超时')

    await vi.advanceTimersByTimeAsync(5000)
    await outcome

    node.port.mute = false

    node.port.injectReply({
      playerType,
      event: WLAudioPlayerEvent.WL_WORKLET_NODE_START_RSP,
      data: { playerType, result: true },
    })
    await vi.advanceTimersByTimeAsync(0)

    expect(audio.isPlayerStarted(playerType)).toBe(false)
    expect(audio.isPlayerPaused(playerType)).toBe(false)

    vi.useRealTimers()

    await expect(audio.startPlay(playerType)).resolves.toBe(true)

    expect(
      node.port.sent.filter((m) => m.event === WLAudioPlayerEvent.WL_WORKLET_NODE_START_REQ).length,
    ).toBe(2)
  }, 10_000)

  it('does not restore a superseded pause timeout after the player stopped', async () => {
    const audio = new WLAudio()

    await audio.init()

    const playerType = WLPlayerType.WL_PTT_SINGLE_PLAYER

    await expect(audio.openPlayer(playerType, 16000)).resolves.toBe(true)
    await expect(audio.startPlay(playerType)).resolves.toBe(true)

    const node = FakeAudioWorkletNode.instances.find(
      (candidate) => candidate.port.playerType === playerType && !candidate.port.isRecorder,
    )

    if (!node) throw new Error('player node was not created')

    node.port.mute = true
    vi.useFakeTimers()

    const pause = audio.pausePlay(playerType)
    const pauseOutcome = expect(pause).rejects.toThrow('请求超时')
    const stop = audio.stopPlay(playerType)

    node.port.injectReply({
      playerType,
      event: WLAudioPlayerEvent.WL_WORKLET_NODE_STOP_RSP,
      data: { playerType, result: true },
    })
    await vi.advanceTimersByTimeAsync(0)
    await expect(stop).resolves.toBe(true)
    expect(audio.isPlayerPaused(playerType)).toBe(false)

    await vi.advanceTimersByTimeAsync(5000)
    await pauseOutcome

    expect(audio.isPlayerPaused(playerType)).toBe(false)
    expect(audio.isPlayerStarted(playerType)).toBe(false)

    node.port.mute = false
    vi.useRealTimers()
    await expect(audio.startPlay(playerType)).resolves.toBe(true)
  }, 10_000)

  it('stops microphone tracks when the recorder closes', async () => {
    const stop = vi.fn()
    const stream = fakeStream(stop)
    const getUserMedia = vi.fn(async () => stream)

    vi.stubGlobal('navigator', {
      userAgent: 'test',
      mediaDevices: { getUserMedia },
    })

    const audio = new WLAudio()

    await audio.init()
    await expect(audio.openRecorder(16000, 20000)).resolves.toBe(true)
    await expect(audio.closeRecorder()).resolves.toBe(true)

    expect(stop).toHaveBeenCalledTimes(1)
  }, 7000)

  it('stops a microphone stream that resolves after the open timeout', async () => {
    vi.useFakeTimers()

    const stop = vi.fn()
    const stream = fakeStream(stop)

    let resolveMedia!: (value: ReturnType<typeof fakeStream>) => void

    const mediaPromise = new Promise<ReturnType<typeof fakeStream>>((resolve) => {
      resolveMedia = resolve
    })

    vi.stubGlobal('navigator', {
      userAgent: 'test',
      mediaDevices: { getUserMedia: () => mediaPromise },
    })

    const audio = new WLAudio()

    await audio.init()

    const opening = audio.openRecorder(16000, 20000)
    const rejection = expect(opening).rejects.toThrow('打开麦克风超时')

    await vi.advanceTimersByTimeAsync(10_000)

    await rejection

    resolveMedia(stream)
    await vi.advanceTimersByTimeAsync(0)

    expect(stop).toHaveBeenCalledTimes(1)
  }, 7000)
})
