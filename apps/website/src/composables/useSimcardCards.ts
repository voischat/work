import type { Ref } from 'vue'
import type { SimCardDto, SimcardPageDto, SimcardType } from '~/api/simcard'
import type { SimCard } from '~/utils/simcard.model'
import type { TableKey } from '~/utils/tableModel'
import { keepPreviousData } from '@tanstack/vue-query'
import { useDebounce } from '@vueuse/core'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { collectAllPages, simcardListUrl, toSimCard } from '~/utils/simcard'
import { BULK_PAGE_SIZE, PAGE_SIZE, SIMCARD_ENDPOINTS, SIMCARD_TYPES } from '~/utils/simcard.model'
import { useWeilaApi } from './useWeilaApi'
import { useWeilaFetch } from './useWeilaFetch'

const TILE_LABELS = ['simcard.tiles.all', 'simcard.tiles.month', 'simcard.tiles.expired'] as const

export function useSimcardCards(enabled: Readonly<Ref<boolean>>) {
  const { t } = useI18n()
  const api = useWeilaApi()

  const cardType = shallowRef<SimcardType>(0)
  const cardPage = shallowRef(0)
  const searchInput = shallowRef('')
  const searchKey = useDebounce(searchInput, 300)
  const searching = computed(() => searchKey.value.trim().length > 0)

  const pageQuery = useWeilaFetch<SimcardPageDto>(
    () => simcardListUrl(cardPage.value, PAGE_SIZE),
    {
      body: () => ({ type: cardType.value }),
    },
    {
      enabled: computed(() => enabled.value && !searching.value),
      placeholderData: keepPreviousData,
    },
  )

  const searchQuery = useWeilaFetch<SimCardDto[]>(
    SIMCARD_ENDPOINTS.searchSimcard,
    {
      body: () => ({
        key: searchKey.value.trim(),
      }),
    },
    {
      enabled: computed(() => enabled.value && searching.value),
      placeholderData: keepPreviousData,
    },
  )

  const countQueries = SIMCARD_TYPES.map(type => useWeilaFetch<SimcardPageDto>(
    simcardListUrl(0, 1),
    {
      body: () => ({ type }),
    },
    { enabled },
  ))

  const cache = new Map<string, SimCard>()

  const rows = computed<SimCard[]>(() => searching.value
    ? (searchQuery.data.value ?? []).map(toSimCard)
    : (pageQuery.data.value?.simcards ?? []).map(toSimCard))

  const total = computed(() => searching.value
    ? (searchQuery.data.value ?? []).length
    : pageQuery.data.value?.count ?? 0)

  const isPending = computed(() => searching.value
    ? searchQuery.isPending.value
    : pageQuery.isPending.value)

  const isFetching = computed(() => searching.value
    ? searchQuery.isFetching.value
    : pageQuery.isFetching.value)

  const tiles = computed(() => SIMCARD_TYPES.map((type, index) => ({
    type,
    label: TILE_LABELS[index],
    count: countQueries[index].data.value?.count ?? 0,
  })))

  watch(rows, (list) => {
    for (const row of list)
      cache.set(row.iccid, row)
  }, { immediate: true })

  const selectedKeys = shallowRef<TableKey[]>([])
  const selecting = shallowRef(false)
  const selectedCount = computed(() => selectedKeys.value.length)
  const allSelected = computed(() => total.value > 0 && selectedKeys.value.length >= total.value)

  watch([cardType, searching], () => {
    cardPage.value = 0
    selectedKeys.value = []
  })

  async function loadAllCards(): Promise<SimCard[]> {
    if (searching.value)
      return rows.value

    const dtos = await collectAllPages<SimCardDto>(async (page) => {
      const result = await api.value.v2.fetch<SimcardPageDto>(simcardListUrl(page, BULK_PAGE_SIZE), {
        body: { type: cardType.value },
      })

      return { count: result.count, items: result.simcards }
    })
    const list = dtos.map(toSimCard)

    for (const card of list)
      cache.set(card.iccid, card)

    return list
  }

  async function toggleAll() {
    if (selecting.value)
      return

    if (allSelected.value) {
      selectedKeys.value = []
      return
    }

    selecting.value = true

    try {
      const list = await loadAllCards()

      selectedKeys.value = list.map(card => card.iccid)
    }
    catch {
      toast.error(t('simcard.selection.failed'))
    }
    finally {
      selecting.value = false
    }
  }

  function selectedRows(): SimCard[] {
    return selectedKeys.value.flatMap((key) => {
      const card = cache.get(String(key))
      return card
        ? [card]
        : []
    })
  }

  function allRows() {
    return loadAllCards()
  }

  async function refresh(): Promise<boolean> {
    const [listResult, ...countResults] = await Promise.all([
      searching.value
        ? searchQuery.refetch()
        : pageQuery.refetch(),
      ...countQueries.map(query => query.refetch()),
    ])

    return !listResult.isError && countResults.every(result => !result.isError)
  }

  function forget(iccid: string) {
    selectedKeys.value = selectedKeys.value.filter(key => key !== iccid)
  }

  return {
    cardType,
    cardPage,
    searchInput,
    searching,
    rows,
    total,
    isPending,
    isFetching,
    tiles,
    selectedKeys,
    selecting,
    selectedCount,
    allSelected,
    toggleAll,
    selectedRows,
    allRows,
    refresh,
    forget,
  }
}
