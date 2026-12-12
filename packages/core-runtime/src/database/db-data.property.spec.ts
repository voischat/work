import { describe, expect, it } from 'vitest'
import { assert, boolean, constantFrom, integer, option, property, string } from 'fast-check'
import {
  WL_IDbSessionStatus,
  WL_IDbSessionType,
  applySessionExtraProfile,
  inheritSessionProfile,
  isGroupSessionType,
  isIndividualSessionType,
  isServiceSessionType,
  type WL_IDbSession,
} from './db-data'

function makeSession(overrides: Partial<WL_IDbSession> = {}): WL_IDbSession {
  return {
    combo_id_type: '9001_18',
    sessionId: '9001',
    sessionType: WL_IDbSessionType.SESSION_CORP_GROUP_TYPE,
    sessionName: '',
    sessionAvatar: '',
    readMsgId: 0,
    lastMsgId: 0,
    latestUpdate: 0,
    status: WL_IDbSessionStatus.SESSION_INVALID,
    ...overrides,
  }
}

const displayName = string({ minLength: 1, maxLength: 12 })
const displayAvatar = string({ minLength: 1, maxLength: 12 })
const definedSessionTypes = Object.values<number>(WL_IDbSessionType)

describe('session profile inheritance', () => {
  it('keeps the resolved name and avatar when the refresh omits them', () => {
    assert(
      property(
        option(displayName, { nil: undefined }),
        option(displayAvatar, { nil: undefined }),
        constantFrom('sessionName', 'name', 'nick'),
        boolean(),
        integer({ min: 1, max: 500 }),
        (name, avatar, nameKey, storeNameInExtra, memberCount) => {
          const extra =
            name && storeNameInExtra ? { memberCount, [nameKey]: name } : { memberCount }

          const existing = makeSession({
            sessionName: name && !storeNameInExtra ? name : '',
            sessionAvatar: avatar ?? '',
            status: WL_IDbSessionStatus.SESSION_ACTIVATE,
            extra: storeNameInExtra || avatar ? extra : { memberCount },
          })

          const incoming = makeSession()

          inheritSessionProfile(incoming, existing)
          applySessionExtraProfile(incoming)

          if (name) expect(incoming.sessionName).toBe(name)

          if (avatar) expect(incoming.sessionAvatar).toBe(avatar)

          expect(incoming.extra?.memberCount).toBe(memberCount)
        },
      ),
    )
  })

  it('never overwrites a profile the incoming session already carries', () => {
    assert(
      property(displayName, displayName, displayAvatar, (incomingName, existingName, avatar) => {
        const incoming = makeSession({
          extra: { sessionName: incomingName, sessionAvatar: avatar },
        })

        const existing = makeSession({ sessionName: existingName, sessionAvatar: avatar })

        inheritSessionProfile(incoming, existing)
        applySessionExtraProfile(incoming)

        expect(incoming.extra?.sessionName).toBe(incomingName)
        expect(incoming.sessionName).toBe(incomingName)
      }),
    )
  })

  it('leaves a session without any resolved profile untouched', () => {
    const incoming = makeSession()
    const existing = makeSession()

    inheritSessionProfile(incoming, existing)

    expect(incoming.extra).toBeUndefined()
    expect(applySessionExtraProfile(incoming)).toBe(false)
    expect(incoming.sessionName).toBe('')
  })
})

describe('session type classification', () => {
  it('classifies every defined session type exactly once', () => {
    const classified = definedSessionTypes
      .filter(
        (sessionType) =>
          isIndividualSessionType(sessionType) ||
          isGroupSessionType(sessionType) ||
          isServiceSessionType(sessionType),
      )
      .toSorted((left, right) => left - right)

    expect(classified).toEqual(
      [
        WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE,
        WL_IDbSessionType.SESSION_GROUP_TYPE,
        WL_IDbSessionType.SESSION_SERVICE_TYPE,
        WL_IDbSessionType.SESSION_CORP_INDIVIDUAL_TYPE,
        WL_IDbSessionType.SESSION_CORP_GROUP_TYPE,
        WL_IDbSessionType.SESSION_CORP_GROUP_TMP_TYPE,
      ].toSorted((left, right) => left - right),
    )
  })

  it('never places one session type in two families', () => {
    assert(
      property(integer({ min: -1000, max: 1000 }), (sessionType) => {
        const matches = [
          isIndividualSessionType(sessionType),
          isGroupSessionType(sessionType),
          isServiceSessionType(sessionType),
        ].filter(Boolean)

        expect(matches.length).toBeLessThanOrEqual(1)
      }),
    )
  })

  it('rejects values that no session type defines', () => {
    assert(
      property(
        integer({ min: -1000, max: 1000 }).filter((value) => !definedSessionTypes.includes(value)),
        (sessionType) => {
          expect(isIndividualSessionType(sessionType)).toBe(false)
          expect(isGroupSessionType(sessionType)).toBe(false)
          expect(isServiceSessionType(sessionType)).toBe(false)
        },
      ),
    )
  })
})
