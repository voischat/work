import type { WL_IDbSession, WL_IDbUserInfo } from '@vois/weila-sdk-core'
import { WL_IDbSessionType } from '@vois/weila-sdk-core'
import { describe, expect, it } from 'vitest'
import { resolveMessageSenderInfos } from './senderInfos'

type SessionShape = Pick<
  WL_IDbSession,
  'sessionId' | 'sessionType' | 'sessionName' | 'sessionAvatar'
>

function makeUser(userId: number, nick = `user-${userId}`): WL_IDbUserInfo {
  return {
    userId,
    weilaNum: String(userId),
    sex: 1,
    nick,
    pinyinName: '',
    avatar: `https://avatar.example/${userId}.png`,
    status: 1,
    userType: 0,
    created: 100,
  }
}

function makeSessionShape(
  sessionId: string,
  sessionType: WL_IDbSession['sessionType'],
  sessionName = '',
  sessionAvatar = '',
): SessionShape {
  return { sessionId, sessionType, sessionName, sessionAvatar }
}

describe('resolveMessageSenderInfos', () => {
  it('copies the sender infos into a new map and leaves the input untouched', () => {
    const known = makeUser(5)
    const input = new Map([[5, known]])

    const result = resolveMessageSenderInfos({ senderInfos: input, loginUser: null, session: null })

    expect(result).not.toBe(input)
    expect(result.get(5)).toBe(known)

    result.delete(5)

    expect(input.has(5)).toBe(true)
  })

  it('adds the login user when not already known', () => {
    const loginUser = makeUser(9, 'me')

    const result = resolveMessageSenderInfos({
      senderInfos: new Map(),
      loginUser,
      session: null,
    })

    expect(result.get(9)).toBe(loginUser)
  })

  it('ignores a login user without a user id', () => {
    const loginUser = { ...makeUser(9, 'me'), userId: 0 }

    const result = resolveMessageSenderInfos({
      senderInfos: new Map(),
      loginUser,
      session: null,
    })

    expect(result.size).toBe(0)
  })

  it('keeps the known entry when the login user is already resolved', () => {
    const known = makeUser(5, 'original')
    const loginUser = makeUser(5, 'login copy')

    const result = resolveMessageSenderInfos({
      senderInfos: new Map([[5, known]]),
      loginUser,
      session: null,
    })

    expect(result.get(5)).toBe(known)
    expect(result.size).toBe(1)
  })

  it('returns the merged copy without a synthesized peer when no session is selected', () => {
    const known = makeUser(5)

    const result = resolveMessageSenderInfos({
      senderInfos: new Map([[5, known]]),
      loginUser: makeUser(9, 'me'),
      session: undefined,
    })

    expect([...result.keys()].toSorted((a, b) => a - b)).toEqual([5, 9])
  })

  it('synthesizes the peer user for an individual session', () => {
    const result = resolveMessageSenderInfos({
      senderInfos: new Map(),
      loginUser: null,
      session: makeSessionShape(
        '42',
        WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
        'Alice',
        'https://avatar.example/42.png',
      ),
    })

    expect(result.get(42)).toEqual({
      userId: 42,
      weilaNum: '42',
      sex: 0,
      nick: 'Alice',
      pinyinName: '',
      avatar: 'https://avatar.example/42.png',
      status: 0,
      userType: 0,
      created: 0,
    })
  })

  it('falls back to the session id for the nick when the individual session has no name', () => {
    const result = resolveMessageSenderInfos({
      senderInfos: new Map(),
      loginUser: null,
      session: makeSessionShape('42', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE),
    })

    const peer = result.get(42)
    expect(peer?.nick).toBe('42')
    expect(peer?.avatar).toBe('')
  })

  it('synthesizes the peer user for a corp individual session too', () => {
    const result = resolveMessageSenderInfos({
      senderInfos: new Map(),
      loginUser: null,
      session: makeSessionShape('42', WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE, 'Colleague'),
    })

    expect(result.get(42)?.nick).toBe('Colleague')
  })

  it('keeps the resolved user when the session peer is already known', () => {
    const known = makeUser(42, 'real profile')

    const result = resolveMessageSenderInfos({
      senderInfos: new Map([[42, known]]),
      loginUser: null,
      session: makeSessionShape('42', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 'Alice'),
    })

    expect(result.get(42)).toBe(known)
    expect(result.size).toBe(1)
  })

  it('ignores an individual session whose id is not a user number', () => {
    const known = makeUser(5)

    const result = resolveMessageSenderInfos({
      senderInfos: new Map([[5, known]]),
      loginUser: null,
      session: makeSessionShape('abc', WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE, 'Ghost'),
    })

    expect([...result.keys()]).toEqual([5])
  })

  it('leaves group, corp group, room and service sessions untouched', () => {
    const known = makeUser(5)
    const sessionTypes = [
      WL_IDbSessionType.SESSION_GROUP_TYPE,
      WL_IDbSessionType.SESSION_CORP_GROUP_TYPE,
      WL_IDbSessionType.SESSION_CORP_GROUP_TMP_TYPE,
      WL_IDbSessionType.SESSION_ROOM_TYPE,
      WL_IDbSessionType.SESSION_SERVICE_TYPE,
    ]

    for (const sessionType of sessionTypes) {
      const result = resolveMessageSenderInfos({
        senderInfos: new Map([[5, known]]),
        loginUser: null,
        session: makeSessionShape('g-1', sessionType, 'Group'),
      })

      expect([...result.keys()], String(sessionType)).toEqual([5])
    }
  })
})
