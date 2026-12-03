import type { VipFlag } from './vipGate'
import type { VipInfo, VipSupports } from '~/stores/auth'
import { describe, expect, it } from 'vitest'
import { isPathVipGated, mayBeVipGated } from './vipGate'

const FLAGS: VipFlag[] = [
  'api',
  'dept',
  'device',
  'group',
  'location',
  'member',
  'member_batch_create',
  'message',
  'simcard',
  'track',
  'track_quick',
]

const ALL_SUPPORTED = Object.fromEntries(FLAGS.map(flag => [flag, true])) as VipSupports
const MASKS = Array.from({ length: 1 << FLAGS.length }, (_, mask) => mask)

function vipFrom(unsupportedMask: number): VipInfo {
  const supports = { ...ALL_SUPPORTED }

  FLAGS.forEach((flag, index) => {
    supports[flag] = (unsupportedMask & (1 << index)) === 0
  })

  return {
    level: 0,
    name: '',
    expired: 0,
    created: 0,
    supports,
  }
}

function unsupportedFrom(mask: number): VipFlag[] {
  return FLAGS.filter((_, index) => (mask & (1 << index)) !== 0)
}

const paths = [
  '/workbench/application',
  '/workbench/realtime-location',
  '/workbench/user-track',
  '/workbench/track_quick',
  '/workbench/device-list',
  '/workbench/member-list',
  '/workbench/group-list',
  '/workbench/message',
  '/workbench/simcard',
  '/workbench/dept',
  '/workbench/api',
  '/home',
  '',
]

describe('an explicit flag gates iff supports[flag] === false', () => {
  const pathWithoutFlagNames = '/workbench/application'

  it('matches the supports bit for every flag and every support combination', () => {
    for (const mask of MASKS) {
      const vip = vipFrom(mask)

      for (const flag of FLAGS)
        expect(isPathVipGated(pathWithoutFlagNames, vip, flag), `mask ${mask} flag ${flag}`).toBe(vip.supports[flag] === false)
    }
  })

  it('gates a missing vip payload whenever a flag is asked for', () => {
    for (const flag of FLAGS) {
      expect(isPathVipGated(pathWithoutFlagNames, undefined, flag), flag).toBe(true)
      expect(isPathVipGated('', undefined, flag), flag).toBe(true)
    }

    expect(isPathVipGated(pathWithoutFlagNames, undefined)).toBe(false)
  })
})

describe('without an explicit flag, a path gates iff an unsupported flag name is a substring', () => {
  it('matches the substring oracle for every support combination and path', () => {
    for (const mask of MASKS) {
      const vip = vipFrom(mask)
      const unsupported = unsupportedFrom(mask)

      for (const path of paths) {
        const expected = unsupported.some(name => path.includes(name))
        expect(isPathVipGated(path, vip), `mask ${mask} path ${path}`).toBe(expected)
      }
    }
  })

  it('leaves every path ungated when supports is absent', () => {
    const vip = {
      ...vipFrom(0),
      supports: undefined,
    } as unknown as VipInfo

    for (const path of paths) {
      expect(isPathVipGated(path, vip), path).toBe(false)
      for (const flag of FLAGS)
        expect(isPathVipGated(path, vip, flag), `${path} ${flag}`).toBe(false)
    }
  })
})

describe('mayBeVipGated is the union of the flag and path checks', () => {
  it('is true iff a flag is given or the path contains a flag name', () => {
    const flags: Array<VipFlag | undefined> = [undefined, ...FLAGS]

    for (const path of paths) {
      for (const flag of flags) {
        const expected = Boolean(flag) || FLAGS.some(name => path.includes(name))
        expect(mayBeVipGated(path, flag), `${path} ${String(flag)}`).toBe(expected)
      }
    }
  })

  it('is false only for a flag-less path that names no flag', () => {
    expect(mayBeVipGated('/home')).toBe(false)
    expect(mayBeVipGated('')).toBe(false)
    expect(mayBeVipGated('/workbench/realtime-location')).toBe(true)
    expect(mayBeVipGated('/home', 'location')).toBe(true)
  })
})

describe('track and track_quick keep their substring distinction explicit', () => {
  it('does not gate a track path when only track_quick is unsupported', () => {
    const vip = vipFrom(1 << FLAGS.indexOf('track_quick'))

    expect(isPathVipGated('/workbench/user-track', vip)).toBe(false)
    expect(isPathVipGated('/x', vip, 'track')).toBe(false)
    expect(isPathVipGated('/workbench/track_quick', vip)).toBe(true)
    expect(isPathVipGated('/x', vip, 'track_quick')).toBe(true)
  })

  it('gates a track_quick path when only track is unsupported, because track is its substring', () => {
    const vip = vipFrom(1 << FLAGS.indexOf('track'))

    expect('/x/track_quick'.includes('track')).toBe(true)
    expect(isPathVipGated('/workbench/user-track', vip)).toBe(true)
    expect(isPathVipGated('/x/track_quick', vip)).toBe(true)
    expect(isPathVipGated('/x', vip, 'track')).toBe(true)
    expect(isPathVipGated('/x', vip, 'track_quick')).toBe(false)
    expect(mayBeVipGated('/x/track_quick')).toBe(true)
  })
})
