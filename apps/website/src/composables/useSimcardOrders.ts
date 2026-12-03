import type { Ref } from 'vue'
import type { RenewOrderDto, RenewOrderPageDto } from '~/api/simcard'
import type { RenewOrder } from '~/utils/simcard.model'
import type { TableKey } from '~/utils/tableModel'
import { keepPreviousData } from '@tanstack/vue-query'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { renewOrderListUrl, toRenewOrder } from '~/utils/simcard'
import { PAGE_SIZE, SIMCARD_ENDPOINTS } from '~/utils/simcard.model'
import { useWeilaApi } from './useWeilaApi'
import { useWeilaFetch } from './useWeilaFetch'

export function useSimcardOrders(enabled: Readonly<Ref<boolean>>) {
  const { t } = useI18n()
  const api = useWeilaApi()

  const orderPage = shallowRef(0)

  const { data, isFetching, refetch } = useWeilaFetch<RenewOrderPageDto>(
    () => renewOrderListUrl(orderPage.value, PAGE_SIZE),
    undefined,
    {
      enabled,
      placeholderData: keepPreviousData,
      staleTime: 0,
    },
  )

  const cache = new Map<string, RenewOrder>()

  const rows = computed<RenewOrder[]>(() => (data.value?.orders ?? []).map(toRenewOrder))
  const total = computed(() => data.value?.count ?? 0)

  watch(rows, (list) => {
    for (const row of list)
      cache.set(row.orderNo, row)
  }, { immediate: true })

  watch(total, (count) => {
    const lastPage = Math.max(0, Math.ceil(count / PAGE_SIZE) - 1)

    if (orderPage.value > lastPage)
      orderPage.value = lastPage
  })

  const selectedKeys = shallowRef<TableKey[]>([])
  const selecting = shallowRef(false)
  const selectedCount = computed(() => selectedKeys.value.length)
  const allSelected = computed(() => total.value > 0 && selectedKeys.value.length >= total.value)

  async function loadAllOrders(): Promise<RenewOrder[]> {
    const dtos = await api.value.v2.fetch<RenewOrderDto[]>(SIMCARD_ENDPOINTS.allRenewOrders)
    const list = dtos.map(toRenewOrder)

    for (const order of list)
      cache.set(order.orderNo, order)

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
      const list = await loadAllOrders()

      selectedKeys.value = list.map(order => order.orderNo)
    }
    catch {
      toast.error(t('simcard.selection.failed'))
    }
    finally {
      selecting.value = false
    }
  }

  function selectedRows(): RenewOrder[] {
    return selectedKeys.value.flatMap((key) => {
      const order = cache.get(String(key))
      return order
        ? [order]
        : []
    })
  }

  function allRows() {
    return loadAllOrders()
  }

  async function refresh(): Promise<boolean> {
    const result = await refetch()

    return !result.isError
  }

  return {
    orderPage,
    rows,
    total,
    isFetching,
    selectedKeys,
    selecting,
    selectedCount,
    allSelected,
    toggleAll,
    selectedRows,
    allRows,
    refresh,
  }
}
