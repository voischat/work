import type { Member } from '~/types/api'
import type { TableFilters } from '~/utils/tableModel'
import { keepPreviousData } from '@tanstack/vue-query'
import { useDebounce } from '@vueuse/core'
import { computed, shallowRef, watch } from 'vue'
import { useWeilaFetch } from './useWeilaFetch'

export function useMemberList(url: () => string, body: () => Record<string, unknown>) {
  const filterInput = shallowRef('')
  const key = useDebounce(filterInput, 300)
  const curPage = shallowRef(0)
  const pageSize = shallowRef(10)
  const filters = shallowRef<TableFilters>({})

  watch(key, () => {
    curPage.value = 0
  })

  const { data, isLoading, isError, refetch } = useWeilaFetch<{ count: number, members: Member[] }>(
    () => `${url()}?page=${curPage.value}&size=${pageSize.value}`,
    {
      body: () => ({
        ...body(),
        ...filters.value,
        key: key.value,
      }),
    },
    { placeholderData: keepPreviousData },
  )

  const members = computed(() => data.value?.members ?? [])

  return {
    filterInput,
    curPage,
    filters,
    data,
    isLoading,
    isError,
    members,
    refetch,
  }
}
