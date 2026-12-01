import type { VipInfo } from '~/stores/auth'
import { objectEntries } from '@antfu/utils'

const VIP_FLAGS = [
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
] as const

export type VipFlag = typeof VIP_FLAGS[number]

export type VipSupports = Record<VipFlag, boolean>

function getUnsupportedNames(vip: VipInfo | undefined): VipFlag[] {
  const supports = vip?.supports
  if (!supports)
    return []
  return objectEntries(supports)
    .filter(([, supported]) => !supported)
    .map(([name]) => name)
}

export function mayBeVipGated(path: string, flag?: VipFlag): boolean {
  return Boolean(flag) || VIP_FLAGS.some(name => path.includes(name))
}

export function isPathVipGated(path: string, vip: VipInfo | undefined, flag?: VipFlag): boolean {
  if (!vip)
    return Boolean(flag)

  const unsupported = getUnsupportedNames(vip)
  if (flag)
    return unsupported.includes(flag)
  return unsupported.some(name => path.includes(name))
}
