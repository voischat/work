<script setup lang="ts">
import type { SimcardType } from '~/api/simcard'
import type { RenewOrder, SimCard } from '~/utils/simcard.model'
import type { SheetColumn } from '~/utils/simcardExport'
import type { TableColumn } from '~/utils/tableModel'
import { computed, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { toast } from '~/components/ui/toast'
import { useSimcardCards } from '~/composables/useSimcardCards'
import { useSimcardOrders } from '~/composables/useSimcardOrders'
import { useSimcardRenewal } from '~/composables/useSimcardRenewal'
import { useSelfInfoStore } from '~/stores/selfInfo'
import { chargeStatusKey, formatFen, isExpiredCard, payStatusKey } from '~/utils/simcard'
import { PAGE_SIZE } from '~/utils/simcard.model'
import { cardRows, exportFileName, exportSheet, orderRows } from '~/utils/simcardExport'

definePage({
  path: '/workbench/simcard',
  name: '/workbench/simcard',
  meta: {
    name: 'submenu.simcard',
    roles: [255],
    vip: 'simcard',
  },
})

const PAY_STATUS_TONES: Record<number, string> = {
  0: 'blue',
  1: 'green',
  2: 'gray',
  3: 'orange',
  4: 'orange',
  5: 'red',
}

const { t } = useI18n()
const selfInfoStore = useSelfInfoStore()
const isOwner = computed(() => selfInfoStore.isOwner)

const activeTab = shallowRef<'cards' | 'orders'>('cards')
const exporting = shallowRef<'cards' | 'orders'>()
const exportAllPrompt = shallowRef<'cards' | 'orders'>()

const {
  cardType,
  cardPage,
  searchInput,
  searching,
  rows: cardList,
  total: cardsTotal,
  isPending: cardsPending,
  isFetching: cardsFetching,
  isError: cardsError,
  tiles,
  selectedKeys: selectedCardKeys,
  selecting: cardsSelecting,
  selectedCount: cardsSelectedCount,
  allSelected: allCardsSelected,
  toggleAll: toggleAllCards,
  selectedRows: selectedCardRows,
  allRows: allCardRows,
  refresh: refreshCards,
  forget: forgetCard,
} = useSimcardCards(isOwner)

const {
  orderPage,
  rows: orderList,
  total: ordersTotal,
  isFetching: ordersFetching,
  isError: ordersError,
  selectedKeys: selectedOrderKeys,
  selecting: ordersSelecting,
  selectedCount: ordersSelectedCount,
  allSelected: allOrdersSelected,
  toggleAll: toggleAllOrders,
  selectedRows: selectedOrderRows,
  allRows: allOrderRows,
  refresh: refreshOrders,
} = useSimcardOrders(computed(() => isOwner.value && activeTab.value === 'orders'))

const { state: renewalState, isBusy: isRenewalBusy, start: startRenewal, close: closeRenewal } = useSimcardRenewal()

const cardColumns = computed<TableColumn<SimCard>[]>(() => [
  {
    key: 'iccid',
    title: t('simcard.columns.iccid'),
  },
  {
    key: 'expiryDate',
    title: t('simcard.columns.expiry-date'),
  },
  {
    key: 'product',
    title: t('simcard.columns.product'),
    mobileHide: true,
  },
  {
    key: 'imei',
    title: t('simcard.columns.imei'),
    mobileHide: true,
  },
  {
    key: 'userNum',
    title: t('simcard.columns.user-num'),
  },
  {
    key: 'userNick',
    title: t('simcard.columns.user-nick'),
  },
  {
    key: 'actions',
    title: t('controls'),
  },
])

const orderColumns = computed<TableColumn<RenewOrder>[]>(() => [
  {
    key: 'orderNo',
    title: t('simcard.columns.order-no'),
  },
  {
    key: 'iccid',
    title: t('simcard.columns.iccid'),
  },
  {
    key: 'amount',
    title: t('simcard.columns.amount'),
  },
  {
    key: 'status',
    title: t('simcard.columns.pay-status'),
  },
  {
    key: 'chargeStatus',
    title: t('simcard.columns.charge-status'),
  },
  {
    key: 'orderDesc',
    title: t('simcard.columns.order-desc'),
  },
  {
    key: 'created',
    title: t('simcard.columns.created'),
  },
])

const cardExportColumns = computed<SheetColumn[]>(() => [
  {
    header: t('simcard.columns.iccid'),
    width: 24,
  },
  {
    header: t('simcard.columns.expiry-date'),
    width: 14,
  },
  {
    header: t('simcard.columns.product'),
    width: 12,
  },
  {
    header: t('simcard.columns.imei'),
    width: 18,
  },
  {
    header: t('simcard.columns.user-num'),
    width: 14,
  },
  {
    header: t('simcard.columns.user-nick'),
    width: 16,
  },
])

const orderExportColumns = computed<SheetColumn[]>(() => [
  {
    header: t('simcard.columns.order-no'),
    width: 24,
  },
  {
    header: t('simcard.columns.iccid'),
    width: 24,
  },
  {
    header: t('simcard.columns.amount'),
    width: 12,
  },
  {
    header: t('simcard.columns.pay-status'),
    width: 14,
  },
  {
    header: t('simcard.columns.charge-status'),
    width: 14,
  },
  {
    header: t('simcard.columns.order-desc'),
    width: 28,
  },
  {
    header: t('simcard.columns.created'),
    width: 20,
  },
])

const exportAllCount = computed(() => exportAllPrompt.value === 'orders'
  ? ordersTotal.value
  : cardsTotal.value)

function onTileClick(type: SimcardType) {
  searchInput.value = ''
  cardType.value = type
}

function payTone(status: number) {
  return PAY_STATUS_TONES[status] ?? 'gray'
}

function payText(status: number) {
  const key = payStatusKey(status)
  return key === 'simcard.pay-status.unknown'
    ? `${t(key)} (${status})`
    : t(key)
}

function cardExportName() {
  const label = t('simcard.export.cards-file')

  if (searching.value)
    return exportFileName(`${label}-${t('simcard.search.file')}`, new Date())

  if (cardType.value === 0)
    return exportFileName(label, new Date())

  const tile = cardType.value === 1
    ? t('simcard.tiles.month')
    : t('simcard.tiles.expired')

  return exportFileName(`${label}-${tile}`, new Date())
}

function writeCardsSheet(rows: SimCard[]) {
  return exportSheet(
    cardExportName(),
    t('simcard.tabs.cards'),
    cardExportColumns.value,
    cardRows(rows),
  )
}

function writeOrdersSheet(rows: RenewOrder[]) {
  return exportSheet(
    exportFileName(t('simcard.export.orders-file'), new Date()),
    t('simcard.tabs.orders'),
    orderExportColumns.value,
    orderRows(rows, {
      pay: payText,
      charge: status => t(chargeStatusKey(status)),
    }),
  )
}

async function exportCards(rows: SimCard[]) {
  if (exporting.value !== undefined)
    return

  exporting.value = 'cards'

  try {
    await writeCardsSheet(rows)
  }
  catch {
    toast.error(t('simcard.export.failed'))
  }
  finally {
    exporting.value = undefined
  }
}

async function exportOrders(rows: RenewOrder[]) {
  if (exporting.value !== undefined)
    return

  exporting.value = 'orders'

  try {
    await writeOrdersSheet(rows)
  }
  catch {
    toast.error(t('simcard.export.failed'))
  }
  finally {
    exporting.value = undefined
  }
}

async function onRefreshCards() {
  if (await refreshCards())
    toast.success(t('message.success'))
}

async function onRefreshOrders() {
  if (await refreshOrders())
    toast.success(t('message.success'))
}

function onExportCards() {
  if (selectedCardKeys.value.length) {
    exportCards(selectedCardRows())
    return
  }

  if (cardList.value.length)
    exportAllPrompt.value = 'cards'
}

function onExportOrders() {
  if (selectedOrderKeys.value.length) {
    exportOrders(selectedOrderRows())
    return
  }

  if (orderList.value.length)
    exportAllPrompt.value = 'orders'
}

async function confirmExportAll() {
  const target = exportAllPrompt.value
  exportAllPrompt.value = undefined

  if (target === undefined || exporting.value !== undefined)
    return

  exporting.value = target

  try {
    if (target === 'cards') {
      await writeCardsSheet(await allCardRows())
      return
    }

    await writeOrdersSheet(await allOrderRows())
  }
  catch {
    toast.error(t('simcard.export.failed'))
  }
  finally {
    exporting.value = undefined
  }
}

watch(() => renewalState.value.kind, (kind) => {
  if (kind === 'paid_done') {
    const current = renewalState.value

    if (current.kind === 'paid_done')
      forgetCard(current.card.iccid)

    refreshCards()
    refreshOrders()
    return
  }

  if (kind === 'closed' || kind === 'failed' || kind === 'timed_out')
    refreshCards()
})
</script>

<template>
  <UiPageHeader :title="$t($route.meta.name || '')" @back="$router.back">
    <UiResult
      v-if="!isOwner"
      status="403"
      :subtitle="t('simcard.no-permission')"
    />
    <UiTabs v-else v-model:active-key="activeTab">
      <UiTabPane key="cards" :title="t('simcard.tabs.cards')">
        <UiCard>
          <div class="mb-3 grid grid-cols-3 gap-3">
            <button
              v-for="tile in tiles"
              :key="tile.type"
              type="button"
              class="flex flex-col items-start gap-1 rounded-sm border px-4 py-3 text-left transition-colors max-md:px-3 max-md:py-2"
              :class="!searching && cardType === tile.type
                ? 'border-[var(--ui-color-primary)] bg-[var(--ui-color-link-light-1)]'
                : 'border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-2)] hover:border-[var(--ui-color-primary)]'"
              @click="onTileClick(tile.type)"
            >
              <span class="text-xs text-[var(--ui-color-text-3)]">{{ t(tile.label) }}</span>
              <span class="text-2xl font-medium leading-none text-[var(--ui-color-text-1)]">{{ tile.count }}</span>
            </button>
          </div>

          <TableToolbar class="mb-3 flex items-center">
            <template #search>
              <UiInputSearch
                v-model="searchInput"
                clearable
                :placeholder="t('simcard.search.placeholder')"
              />
            </template>
            <template #actions>
              <div class="flex flex-wrap items-center justify-end gap-2 max-md:w-full">
                <span class="text-xs text-[var(--ui-color-text-3)]">
                  {{ t('simcard.selection.selected', { count: cardsSelectedCount }) }}
                </span>
                <UiButton size="small" :loading="cardsSelecting" :disabled="cardsTotal === 0" @click="toggleAllCards">
                  <template #icon>
                    <i class="i-carbon-checkbox-checked" />
                  </template>
                  {{ allCardsSelected ? t('simcard.selection.clear') : t('simcard.selection.all') }}
                </UiButton>
                <UiButton
                  size="small"
                  :loading="exporting === 'cards'"
                  :disabled="exporting !== undefined || (!cardList.length && !selectedCardKeys.length)"
                  @click="onExportCards"
                >
                  <template #icon>
                    <i class="i-carbon-download" />
                  </template>
                  {{ t('simcard.export.action') }}
                </UiButton>
                <UiButton size="small" :loading="cardsFetching" @click="onRefreshCards">
                  <template #icon>
                    <i class="i-carbon-renew" />
                  </template>
                  {{ t('button.refresh') }}
                </UiButton>
              </div>
            </template>
          </TableToolbar>

          <UiEmpty
            v-if="!cardsPending && !cardsFetching && !cardsError && cardsTotal === 0"
            :description="searching ? t('simcard.search.empty') : t('simcard.cards.empty')"
          />
          <DataTable
            v-else
            v-model:page="cardPage"
            v-model:selected="selectedCardKeys"
            selectable
            row-key="iccid"
            :columns="cardColumns"
            :data="cardList"
            :total="cardsTotal"
            :page-size="PAGE_SIZE"
            :loading="cardsPending || cardsFetching"
            :error="cardsError"
            @retry="refreshCards"
          >
            <template #cell-expiryDate="{ record }">
              <div class="flex items-center gap-2">
                <span>{{ record.expiryDate }}</span>
                <UiTag v-if="isExpiredCard(record.expiryDate, new Date())" color="red" size="small">
                  {{ t('simcard.tags.expired') }}
                </UiTag>
              </div>
            </template>
            <template #cell-actions="{ record }">
              <UiButton
                variant="primary"
                size="small"
                :disabled="isRenewalBusy"
                @click="startRenewal(record)"
              >
                {{ t('simcard.renew.action') }}
              </UiButton>
            </template>
          </DataTable>
        </UiCard>
      </UiTabPane>

      <UiTabPane key="orders" :title="t('simcard.tabs.orders')">
        <UiCard>
          <TableToolbar class="mb-3 flex items-center">
            <template #actions>
              <div class="flex flex-wrap items-center justify-end gap-2 max-md:w-full">
                <span class="text-xs text-[var(--ui-color-text-3)]">
                  {{ t('simcard.selection.selected', { count: ordersSelectedCount }) }}
                </span>
                <UiButton size="small" :loading="ordersSelecting" :disabled="ordersTotal === 0" @click="toggleAllOrders">
                  <template #icon>
                    <i class="i-carbon-checkbox-checked" />
                  </template>
                  {{ allOrdersSelected ? t('simcard.selection.clear') : t('simcard.selection.all') }}
                </UiButton>
                <UiButton
                  size="small"
                  :loading="exporting === 'orders'"
                  :disabled="exporting !== undefined || (!orderList.length && !selectedOrderKeys.length)"
                  @click="onExportOrders"
                >
                  <template #icon>
                    <i class="i-carbon-download" />
                  </template>
                  {{ t('simcard.export.action') }}
                </UiButton>
                <UiButton size="small" :loading="ordersFetching" @click="onRefreshOrders">
                  <template #icon>
                    <i class="i-carbon-renew" />
                  </template>
                  {{ t('button.refresh') }}
                </UiButton>
              </div>
            </template>
          </TableToolbar>

          <DataTable
            v-model:page="orderPage"
            v-model:selected="selectedOrderKeys"
            selectable
            row-key="orderNo"
            :columns="orderColumns"
            :data="orderList"
            :total="ordersTotal"
            :page-size="PAGE_SIZE"
            :loading="ordersFetching"
            :error="ordersError"
            @retry="refreshOrders"
          >
            <template #cell-amount="{ record }">
              {{ formatFen(record.amountFen) }}
            </template>
            <template #cell-status="{ record }">
              <UiTag :color="payTone(record.status)">
                {{ payText(record.status) }}
              </UiTag>
            </template>
            <template #cell-chargeStatus="{ record }">
              {{ t(chargeStatusKey(record.chargeStatus)) }}
            </template>
          </DataTable>
        </UiCard>
      </UiTabPane>
    </UiTabs>

    <RenewSimcardModal :state="renewalState" @close="closeRenewal" />
    <UiModal
      :model-value="exportAllPrompt !== undefined"
      :title="t('simcard.export.all-title')"
      @cancel="exportAllPrompt = undefined"
    >
      <p>{{ t('simcard.export.all-hint', { count: exportAllCount }) }}</p>
      <template #footer>
        <UiButton @click="exportAllPrompt = undefined">
          {{ t('button.cancel') }}
        </UiButton>
        <UiButton variant="primary" @click="confirmExportAll">
          {{ t('simcard.export.all-confirm') }}
        </UiButton>
      </template>
    </UiModal>
  </UiPageHeader>
</template>
