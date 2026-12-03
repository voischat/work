import type { QueryClient } from '@tanstack/vue-query'

type CacheSnapshot = Array<[readonly unknown[], unknown]>

const MEMBER_LIST_KEYS = [
  'corp/address/get-member-list',
  'corp/address/get-dept-member-list',
  'corp/group/get-group-member-list',
] as const

export function snapshotMemberLists(qc: QueryClient): CacheSnapshot {
  return MEMBER_LIST_KEYS.flatMap(key => qc.getQueriesData({
    queryKey: [key],
  }))
}

export function removeMemberFromLists(qc: QueryClient, userId: number): void {
  for (const queryKey of MEMBER_LIST_KEYS) {
    qc.setQueriesData({
      queryKey: [queryKey],
    }, (data: unknown) => removeMember(data, userId))
  }
}

export function restoreSnapshot(qc: QueryClient, snapshot: CacheSnapshot): void {
  for (const [key, data] of snapshot)
    qc.setQueryData(key, data)
}

function removeMember(data: unknown, userId: number): unknown {
  if (Array.isArray(data))
    return data.filter(item => Number((item as { user_id?: unknown }).user_id) !== userId)

  if (!data || typeof data !== 'object')
    return data

  const page = data as { count?: number, members?: unknown[] }
  if (!Array.isArray(page.members))
    return data

  const members = page.members.filter(item => Number((item as { user_id?: unknown }).user_id) !== userId)
  return {
    ...page,
    count: Math.max(0, (page.count ?? page.members.length) - (page.members.length - members.length)),
    members,
  }
}
