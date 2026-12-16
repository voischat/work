import type { WL_IDbLocationShared, WL_IDbSession } from '@vois/weila-sdk-core'
import { WL_IDbSessionStatus, WL_IDbSessionType } from '@vois/weila-sdk-core'
import { effectScope } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWeilaChatSend } from './useWeilaChatSend'

type SendMethod = 'text' | 'position' | 'image' | 'file' | 'video'

type SendRecord = {
  method: SendMethod
  sessionId: string
  sessionType: number
  payload: unknown
}

class TestCore {
  readonly sent: SendRecord[] = []
  failMethod: SendMethod | null = null
  falseMethod: SendMethod | null = null

  weila_sendTextMsg = (sessionId: string, sessionType: number, text: string): Promise<boolean> =>
    this.record('text', sessionId, sessionType, text)

  weila_sendPosition = (
    sessionId: string,
    sessionType: number,
    position: WL_IDbLocationShared,
  ): Promise<boolean> => this.record('position', sessionId, sessionType, position)

  weila_sendImage = (
    sessionId: string,
    sessionType: number,
    filename: string,
    file: File,
  ): Promise<boolean> => this.record('image', sessionId, sessionType, { filename, file })

  weila_sendFile = (
    sessionId: string,
    sessionType: number,
    filename: string,
    file: File,
  ): Promise<boolean> => this.record('file', sessionId, sessionType, { filename, file })

  weila_sendVideo = (
    sessionId: string,
    sessionType: number,
    filename: string,
    file: File,
  ): Promise<boolean> => this.record('video', sessionId, sessionType, { filename, file })

  private record(
    method: SendMethod,
    sessionId: string,
    sessionType: number,
    payload: unknown,
  ): Promise<boolean> {
    this.sent.push({ method, sessionId, sessionType, payload })
    if (this.failMethod === method) return Promise.reject(new Error('backend rejected'))
    if (this.falseMethod === method) return Promise.resolve(false)
    return Promise.resolve(true)
  }
}

function makeSession(): WL_IDbSession {
  return {
    combo_id_type: `77_${WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE}`,
    sessionId: '77',
    sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
    sessionName: 'tester',
    sessionAvatar: '',
    readMsgId: 0,
    lastMsgId: 0,
    latestUpdate: 0,
    status: WL_IDbSessionStatus.SESSION_ACTIVATE,
  }
}

function mountSend<C extends TestCore | null>(
  core: C,
  initial: {
    session?: WL_IDbSession | null
    beforeSend?: (session: WL_IDbSession) => boolean | Promise<boolean>
  } = {},
) {
  const session = initial.session === undefined ? makeSession() : initial.session
  const counters = { blocked: 0, sent: 0 }
  const scope = effectScope()
  let send!: ReturnType<typeof useWeilaChatSend>

  scope.run(() => {
    send = useWeilaChatSend({
      getCore: () => core,
      getSession: () => session,
      beforeSend: initial.beforeSend,
      onBlocked: () => {
        counters.blocked += 1
      },
      onSent: () => {
        counters.sent += 1
      },
    })
  })

  return { core, session, counters, send }
}

function makeFile(name: string, type: string): File {
  return new File([new Uint8Array([1, 2, 3])], name, { type })
}

describe('useWeilaChatSend gate', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('allows sending when no session is selected and skips the beforeSend hook', async () => {
    let gateCalls = 0
    const { send } = mountSend(new TestCore(), {
      session: null,
      beforeSend: () => {
        gateCalls += 1
        return false
      },
    })

    expect(await send.checkSendAllowed()).toBe(true)
    expect(gateCalls).toBe(0)
  })

  it('allows sending when no beforeSend hook is configured', async () => {
    const { send } = mountSend(new TestCore())

    expect(await send.checkSendAllowed()).toBe(true)
  })

  it('refuses and reports when beforeSend rejects the session', async () => {
    const gateSession: WL_IDbSession[] = []
    const { session, counters, send } = mountSend(new TestCore(), {
      beforeSend: (candidate) => {
        gateSession.push(candidate)
        return false
      },
    })

    expect(await send.checkSendAllowed()).toBe(false)
    expect(gateSession[0]).toBe(session)
    expect(counters.blocked).toBe(1)
    expect(counters.sent).toBe(0)
  })

  it('awaits an async beforeSend verdict before reporting', async () => {
    const { counters, send } = mountSend(new TestCore(), {
      beforeSend: () => Promise.resolve(false),
    })

    expect(await send.checkSendAllowed()).toBe(false)
    expect(counters.blocked).toBe(1)
  })
})

describe('useWeilaChatSend sendText', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns failed without sending when the core is missing', async () => {
    const { counters, send } = mountSend(null)

    expect(await send.sendText('hello')).toBe('failed')
    expect(counters.sent).toBe(0)
    expect(counters.blocked).toBe(0)
  })

  it('returns failed without sending when no session is selected', async () => {
    const { counters, send } = mountSend(new TestCore(), { session: null })

    expect(await send.sendText('hello')).toBe('failed')
    expect(counters.sent).toBe(0)
    expect(counters.blocked).toBe(0)
  })

  it('returns blocked without sending when the gate refuses', async () => {
    const { core, counters, send } = mountSend(new TestCore(), { beforeSend: () => false })

    expect(await send.sendText('hello')).toBe('blocked')
    expect(core.sent).toHaveLength(0)
    expect(counters.blocked).toBe(1)
    expect(counters.sent).toBe(0)
  })

  it('sends the text to the selected session and reports sent', async () => {
    const { core, counters, send } = mountSend(new TestCore())

    expect(await send.sendText('hello')).toBe('sent')
    expect(core.sent).toEqual([
      {
        method: 'text',
        sessionId: '77',
        sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
        payload: 'hello',
      },
    ])
    expect(counters.sent).toBe(1)
    expect(counters.blocked).toBe(0)
  })

  it('returns failed and skips onSent when the core rejects the text', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { core, counters, send } = mountSend(new TestCore())

    core.failMethod = 'text'

    expect(await send.sendText('hello')).toBe('failed')
    expect(counters.sent).toBe(0)
  })

  it('propagates a throwing beforeSend to the caller', async () => {
    const boom = new Error('gate exploded')
    const { core, send } = mountSend(new TestCore(), {
      beforeSend: () => {
        throw boom
      },
    })

    await expect(send.sendText('hello')).rejects.toBe(boom)
    expect(core.sent).toHaveLength(0)
  })
})

describe('useWeilaChatSend sendLocation', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns false without sending when the core is missing', async () => {
    const { counters, send } = mountSend(null)

    expect(await send.sendLocation({ locationType: '', latitude: 1, longitude: 2 })).toBe(false)
    expect(counters.sent).toBe(0)
    expect(counters.blocked).toBe(0)
  })

  it('returns false without sending when the gate refuses', async () => {
    const { core, counters, send } = mountSend(new TestCore(), { beforeSend: () => false })

    expect(await send.sendLocation({ locationType: '', latitude: 1, longitude: 2 })).toBe(false)
    expect(core.sent).toHaveLength(0)
    expect(counters.blocked).toBe(1)
  })

  it('sends the normalized location with the missing fields filled', async () => {
    const { core, counters, send } = mountSend(new TestCore())

    const result = await send.sendLocation({
      locationType: '',
      latitude: 31.23,
      longitude: 121.47,
      title: 'People Square',
      mapUrl: ' https://example.com/map.png?size=big ',
    })

    expect(result).toBe(true)
    expect(core.sent).toEqual([
      {
        method: 'position',
        sessionId: '77',
        sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
        payload: {
          locationType: 'gcj02',
          latitude: 31.23,
          longitude: 121.47,
          title: 'People Square',
          name: 'People Square',
          address: '',
          mapUrl: 'https://example.com/map.png?size=big',
        },
      },
    ])
    expect(counters.sent).toBe(1)
  })

  it('keeps only image and staticmap mapUrls and drops the rest', async () => {
    const { core, send } = mountSend(new TestCore())
    const cases = [
      {
        mapUrl: 'https://restapi.amap.com/v3/staticmap?location=121.47,31.23',
        expected: 'https://restapi.amap.com/v3/staticmap?location=121.47,31.23',
      },
      {
        mapUrl: 'https://maps.googleapis.com/maps/api/staticmap?center=shanghai',
        expected: 'https://maps.googleapis.com/maps/api/staticmap?center=shanghai',
      },
      { mapUrl: 'https://example.com/photo.webp', expected: 'https://example.com/photo.webp' },
      { mapUrl: 'https://example.com/map', expected: '' },
      { mapUrl: '   ', expected: '' },
    ]

    for (const testCase of cases) {
      core.sent.length = 0
      const result = await send.sendLocation({
        locationType: 'gcj02',
        latitude: 1,
        longitude: 2,
        mapUrl: testCase.mapUrl,
      })

      expect(result, testCase.mapUrl).toBe(true)
      const record = core.sent[0]
      expect(record?.method, testCase.mapUrl).toBe('position')
      expect(record?.payload, testCase.mapUrl).toMatchObject({ mapUrl: testCase.expected })
    }
  })

  it('reports the core verdict and still fires onSent when the API returns false', async () => {
    const { core, counters, send } = mountSend(new TestCore())

    core.falseMethod = 'position'

    expect(await send.sendLocation({ locationType: '', latitude: 1, longitude: 2 })).toBe(false)
    expect(counters.sent).toBe(1)
  })

  it('returns false without onSent when the core throws', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { core, counters, send } = mountSend(new TestCore())

    core.failMethod = 'position'

    expect(await send.sendLocation({ locationType: '', latitude: 1, longitude: 2 })).toBe(false)
    expect(counters.sent).toBe(0)
  })
})

describe('useWeilaChatSend media sends', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('returns without sending or gating when the core is missing', async () => {
    let gateCalls = 0
    const { counters, send } = mountSend(null, {
      beforeSend: () => {
        gateCalls += 1
        return false
      },
    })

    await send.sendImage(makeFile('photo.png', 'image/png'))

    expect(gateCalls).toBe(0)
    expect(counters.sent).toBe(0)
    expect(counters.blocked).toBe(0)
  })

  it('returns without sending when no session is selected', async () => {
    const { counters, send } = mountSend(new TestCore(), { session: null })

    await send.sendImage(makeFile('photo.png', 'image/png'))

    expect(counters.sent).toBe(0)
    expect(counters.blocked).toBe(0)
  })

  it('returns without sending when the gate refuses', async () => {
    const { core, counters, send } = mountSend(new TestCore(), { beforeSend: () => false })

    await send.sendImage(makeFile('photo.png', 'image/png'))

    expect(core.sent).toHaveLength(0)
    expect(counters.blocked).toBe(1)
    expect(counters.sent).toBe(0)
  })

  it('sends the image file under the selected session', async () => {
    const { core, counters, send } = mountSend(new TestCore())
    const file = makeFile('photo.png', 'image/png')

    await send.sendImage(file)

    expect(core.sent).toEqual([
      {
        method: 'image',
        sessionId: '77',
        sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
        payload: { filename: 'photo.png', file },
      },
    ])
    expect(core.sent[0]?.payload).toMatchObject({ file })
    expect(counters.sent).toBe(1)
  })

  it('swallows a core rejection without onSent', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { core, counters, send } = mountSend(new TestCore())

    core.failMethod = 'image'

    await send.sendImage(makeFile('photo.png', 'image/png'))

    expect(counters.sent).toBe(0)
  })

  it('sends files through the file channel', async () => {
    const { core, send } = mountSend(new TestCore())
    const file = makeFile('report.pdf', 'application/pdf')

    await send.sendFile(file)

    expect(core.sent).toEqual([
      {
        method: 'file',
        sessionId: '77',
        sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
        payload: { filename: 'report.pdf', file },
      },
    ])
  })

  it('sends videos through the video channel', async () => {
    const { core, send } = mountSend(new TestCore())
    const file = makeFile('clip.mp4', 'video/mp4')

    await send.sendVideo(file)

    expect(core.sent).toEqual([
      {
        method: 'video',
        sessionId: '77',
        sessionType: WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
        payload: { filename: 'clip.mp4', file },
      },
    ])
  })

  it('returns without sending videos when the gate refuses', async () => {
    const { core, counters, send } = mountSend(new TestCore(), { beforeSend: () => false })

    await send.sendVideo(makeFile('clip.mp4', 'video/mp4'))

    expect(core.sent).toHaveLength(0)
    expect(counters.blocked).toBe(1)
  })
})
