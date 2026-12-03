import type { QueryClient } from '@tanstack/vue-query'

const ORG_PREFIXES = ['corp/address/', 'corp/group/']

export function invalidateOrgData(qc: QueryClient): void {
  qc.invalidateQueries({
    predicate: (query) => {
      const key = query.queryKey[0]
      return typeof key === 'string'
        && (ORG_PREFIXES.some(prefix => key.startsWith(prefix)) || key === 'corp/org/get-my-org')
    },
  })
}
