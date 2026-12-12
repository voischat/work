<script setup lang="ts" generic="Row">
import type { TableColumn, TableFilters, TableFilterValue, TableKey } from '~/utils/tableModel'
import { onClickOutside, onKeyStroke, useEventListener, useMediaQuery } from '@vueuse/core'
import { computed, reactive, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { filterRows, pageItems } from '~/utils/tableModel'
import { includesAll, toggleKey, toggleKeys } from '~/utils/tableSelection'

const props = withDefaults(defineProps<{
  columns: TableColumn<Row>[]
  data: Row[]
  total: number
  pageSize?: number
  size?: 'medium' | 'large'
  fixedLayout?: boolean
  selectable?: boolean
  rowKey?: string
  selected?: TableKey[]
  loading?: boolean
  error?: boolean
}>(), {
  pageSize: 10,
  size: 'medium',
  fixedLayout: false,
  selectable: false,
  rowKey: '',
  selected: () => [],
  loading: false,
  error: false,
})

const emit = defineEmits<{
  (e: 'rowClick', row: Row, event: MouseEvent): void
  (e: 'filterChange', filters: TableFilters): void
  (e: 'update:selected', keys: TableKey[]): void
  (e: 'retry'): void
}>()

const page = defineModel<number>('page', { required: true })

const { t } = useI18n()

const isMobile = useMediaQuery('(max-width: 767.98px)')
const actionColumn = computed(() => props.columns.find(column => column.key === 'actions'))
const avatarColumn = computed(() => props.columns.find(column => column.key === 'avatar'))
const primaryColumn = computed(() => props.columns.find(column => column.key === 'name' || column.key === 'title'))
const stateColumn = computed(() => props.columns.find(column => column.key === 'state'))
const filterColumns = computed(() => props.columns.filter(column => Boolean(column.filter)))
const cardColumns = computed(() => props.columns.filter(column =>
  column !== actionColumn.value
  && column !== avatarColumn.value
  && column !== primaryColumn.value
  && column !== stateColumn.value
  && !column.mobileHide,
))

const popupWidth = 130

const filters = shallowRef<TableFilters>({})
const draft = reactive<Record<string, TableFilterValue[]>>({})
const popup = shallowRef<{ key: string, left: number, top: number }>()
const popupElement = shallowRef<HTMLElement>()

const visibleRows = computed(() => filterRows(props.data, props.columns, filters.value))
const showSkeleton = computed(() => props.loading && visibleRows.value.length === 0)
const showError = computed(() => Boolean(props.error) && visibleRows.value.length === 0)
const pageCount = computed(() => Math.max(1, Math.ceil(props.total / props.pageSize)))
const pagerItems = computed(() => pageItems(page.value + 1, pageCount.value))
const activeFilter = computed(() => {
  const key = popup.value?.key
  return key
    ? props.columns.find(column => column.key === key)?.filter
    : undefined
})

const paddingClass = computed(() => props.size === 'large'
  ? 'py-[9px]'
  : 'py-[7px]')

const selectionActive = computed(() => props.selectable && Boolean(props.rowKey))
const pageKeys = computed<TableKey[]>(() => selectionActive.value
  ? visibleRows.value.map(row => rowKeyOf(row))
  : [])
const pageAllSelected = computed(() => includesAll(props.selected, pageKeys.value))
const pageSomeSelected = computed(() => pageKeys.value.some(key => props.selected.includes(key)))

onClickOutside(popupElement, (event) => {
  const target = event.target
  if (target instanceof Element && target.closest('.data-table-filter'))
    return
  closeFilter()
})
onKeyStroke('Escape', closeFilter)
useEventListener(window, 'resize', closeFilter)
useEventListener(window, 'scroll', closeFilter)

function cellValue(row: Row, key: string): unknown {
  return (row as Record<string, unknown>)[key]
}

function isFilterActive(key: string): boolean {
  return Boolean(filters.value[key]?.length)
}

function openFilter(key: string, event: MouseEvent): void {
  if (popup.value?.key === key) {
    closeFilter()
    return
  }

  const trigger = event.currentTarget

  if (!(trigger instanceof HTMLElement))
    return

  draft[key] = [
    ...(filters.value[key] ?? []),
  ]

  const rect = trigger.getBoundingClientRect()
  const left = Math.min(Math.max(4, rect.left + rect.width / 2 - popupWidth / 2), window.innerWidth - popupWidth - 4)

  popup.value = { key, left, top: rect.bottom + 1 }
}

function closeFilter(): void {
  popup.value = undefined
}

function setDraftValue(key: string, value: TableFilterValue): void {
  draft[key] = [value]
}

function toggleDraftOption(key: string, value: TableFilterValue, event: Event): void {
  const checked = (event.target as HTMLInputElement).checked
  const current = draft[key] ?? []
  draft[key] = checked
    ? [...current, value]
    : current.filter(item => item !== value)
}

function applyFilter(key: string): void {
  const next = { ...filters.value }
  const values = draft[key] ?? []

  if (values.length)
    next[key] = [...values]
  else
    delete next[key]

  filters.value = next
  closeFilter()
  emit('filterChange', next)
}

function resetFilter(key: string): void {
  draft[key] = []
  applyFilter(key)
}

function goToPage(index: number): void {
  page.value = index
}

function onRowClick(row: Row, event: MouseEvent): void {
  const target = event.target

  if (!(target instanceof HTMLElement))
    return
  if (target.tagName !== 'TD' && !target.classList.contains('data-table-cell'))
    return

  emit('rowClick', row, event)
}

function onCardClick(row: Row, event: MouseEvent): void {
  const target = event.target

  if (target instanceof Element && target.closest('button, a, input, select, textarea, label, .ui-switch, .ui-checkbox, .ui-radio'))
    return

  emit('rowClick', row, event)
}

const SKELETON_WIDTHS = ['72%', '48%', '60%', '40%', '64%']

function skeletonWidth(index: number): string {
  return SKELETON_WIDTHS[index % SKELETON_WIDTHS.length]!
}

function rowKeyOf(row: Row): TableKey {
  const key = cellValue(row, props.rowKey)
  return typeof key === 'number'
    ? key
    : String(key)
}

function isRowSelected(row: Row): boolean {
  return props.selected.includes(rowKeyOf(row))
}

function onPageSelect(checked: boolean): void {
  emit('update:selected', toggleKeys(props.selected, pageKeys.value, checked))
}

function onRowSelect(row: Row, checked: boolean): void {
  emit('update:selected', toggleKey(props.selected, rowKeyOf(row), checked))
}
</script>

<template>
  <div class="data-table w-full" :aria-busy="loading ? 'true' : undefined">
    <div v-if="isMobile && filterColumns.length" class="data-table-mobile-filters">
      <button
        v-for="column in filterColumns" :key="column.key"
        type="button"
        class="data-table-filter data-table-mobile-filter"
        :class="{ 'data-table-filter-active': isFilterActive(column.key) }"
        :aria-expanded="popup?.key === column.key"
        :aria-label="column.title"
        @click.stop="openFilter(column.key, $event)"
      >
        <i class="i-carbon-filter" />
        <span>{{ column.title }}</span>
        <i v-if="isFilterActive(column.key)" class="i-carbon-checkmark" />
      </button>
    </div>
    <div v-if="selectionActive && isMobile" class="data-table-select-page mb-[10px] flex items-center">
      <UiCheckbox
        :model-value="pageAllSelected"
        :indeterminate="pageSomeSelected && !pageAllSelected"
        @change="onPageSelect"
      >
        {{ t('table.select-page') }}
      </UiCheckbox>
    </div>
    <div v-if="isMobile" class="data-table-cards" :class="loading && visibleRows.length ? 'opacity-60' : ''">
      <template v-if="showSkeleton">
        <div v-for="index in pageSize" :key="`skeleton-${index}`" class="data-table-card" aria-hidden="true">
          <div class="data-table-card-head">
            <div class="data-table-card-primary">
              <UiSkeletonLine :rows="1" :widths="['56%']" />
            </div>
          </div>
          <div class="data-table-card-grid">
            <div v-for="field in 3" :key="field" class="data-table-card-field">
              <UiSkeletonLine :rows="2" :widths="['36%', '64%']" />
            </div>
          </div>
        </div>
      </template>
      <div v-else-if="showError" class="data-table-card-empty">
        <i class="i-carbon-warning-alt" />
        <span>{{ t('load-error') }}</span>
        <UiButton size="small" @click="emit('retry')">
          {{ t('retry') }}
        </UiButton>
      </div>
      <div v-else-if="!visibleRows.length" class="data-table-card-empty">
        <i class="i-carbon-data-table" />
        <span>{{ t('no-data') }}</span>
      </div>
      <div
        v-for="(row, index) in visibleRows" :key="index"
        class="data-table-card"
        @click="onCardClick(row, $event)"
      >
        <div v-if="selectionActive" class="mb-[8px] flex items-center" @click.stop>
          <UiCheckbox
            :model-value="isRowSelected(row)"
            @change="onRowSelect(row, $event)"
          />
        </div>
        <div v-if="primaryColumn || avatarColumn || stateColumn" class="data-table-card-head">
          <div v-if="avatarColumn" class="data-table-card-avatar">
            <slot :name="`cell-${avatarColumn.key}`" :record="row" :index="index" />
          </div>
          <div v-if="primaryColumn" class="data-table-card-primary">
            <slot :name="`cell-${primaryColumn.key}`" :record="row" :index="index">
              {{ cellValue(row, primaryColumn.key) || cellValue(row, 'user_num') }}
            </slot>
          </div>
          <div v-if="stateColumn" class="data-table-card-state" @click.stop>
            <slot :name="`cell-${stateColumn.key}`" :record="row" :index="index" />
          </div>
        </div>

        <div class="data-table-card-grid">
          <div v-for="column in cardColumns" :key="column.key" class="data-table-card-field">
            <div class="data-table-card-label">
              <span>{{ column.title }}</span>
            </div>
            <div class="data-table-card-value">
              <slot :name="`cell-${column.key}`" :record="row" :index="index">
                {{ cellValue(row, column.key) }}
              </slot>
            </div>
          </div>
        </div>

        <div v-if="actionColumn" class="data-table-card-actions" @click.stop>
          <slot :name="`card-${actionColumn.key}`" :record="row" :index="index">
            <slot :name="`cell-${actionColumn.key}`" :record="row" :index="index" />
          </slot>
        </div>
      </div>
    </div>

    <div v-else class="data-table-scroll overflow-x-auto border-t border-l border-r border-[var(--ui-color-border-2)]" :class="loading && visibleRows.length ? 'opacity-60' : ''" @scroll.passive="closeFilter">
      <table
        class="data-table-element w-full min-w-full border-separate border-spacing-0 text-[14px] leading-[22px] text-[var(--ui-color-text-1)]"
        :class="fixedLayout ? 'table-fixed' : 'table-auto'"
      >
        <colgroup>
          <col v-if="selectionActive" style="width: 44px">
          <col
            v-for="column in columns"
            :key="column.key"
            :style="column.width ? { width: `${column.width}px` } : undefined"
          >
        </colgroup>
        <thead>
          <tr>
            <th
              v-if="selectionActive"
              class="data-table-th data-table-select-head relative border-b border-[var(--ui-color-border-2)] bg-[var(--ui-color-fill-2)] p-0 text-left font-medium"
            >
              <div class="flex items-center px-[12px]" :class="paddingClass" @click.stop>
                <UiCheckbox
                  :model-value="pageAllSelected"
                  :indeterminate="pageSomeSelected && !pageAllSelected"
                  @change="onPageSelect"
                />
              </div>
            </th>
            <th
              v-for="column in columns"
              :key="column.key"
              class="data-table-th relative border-b border-[var(--ui-color-border-2)] bg-[var(--ui-color-fill-2)] p-0 text-left font-medium"
              :class="{ 'sticky right-0 z-20': column.fixedRight }"
            >
              <div class="flex items-center gap-1 px-[16px]" :class="paddingClass">
                <span>{{ column.title }}</span>
                <button
                  v-if="column.filter"
                  type="button"
                  class="data-table-filter inline-flex h-[24px] w-[24px] flex-none items-center justify-center text-[var(--ui-color-text-2)] transition-colors hover:bg-[var(--ui-color-fill-3)]"
                  :class="{ 'data-table-filter-active text-primary': isFilterActive(column.key) }"
                  :aria-expanded="popup?.key === column.key"
                  aria-haspopup="dialog"
                  :aria-label="column.title"
                  @click="openFilter(column.key, $event)"
                >
                  <i class="i-carbon-filter text-[13px]" />
                </button>
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <template v-if="showSkeleton">
            <tr v-for="index in pageSize" :key="`skeleton-${index}`" aria-hidden="true">
              <td
                v-if="selectionActive"
                class="data-table-td border-b border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)] p-0 align-middle"
              >
                <div class="flex items-center px-[12px]" :class="paddingClass">
                  <UiSkeletonLine :rows="1" :widths="['16px']" />
                </div>
              </td>
              <td
                v-for="(column, columnIndex) in columns"
                :key="column.key"
                class="data-table-td border-b border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)] p-0 align-middle"
              >
                <div class="data-table-cell flex items-center px-[16px]" :class="paddingClass">
                  <UiSkeletonLine :rows="1" :widths="[skeletonWidth(columnIndex)]" />
                </div>
              </td>
            </tr>
          </template>
          <tr v-else-if="showError">
            <td :colspan="columns.length + (selectionActive ? 1 : 0)" class="border-b border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)] px-[16px] py-[16px]">
              <div class="flex flex-col items-center justify-center gap-[8px] text-[var(--ui-color-text-3)]">
                <i class="i-carbon-warning-alt text-[42px] text-[var(--ui-color-danger)]" />
                <span>{{ t('load-error') }}</span>
                <UiButton size="small" @click="emit('retry')">
                  {{ t('retry') }}
                </UiButton>
              </div>
            </td>
          </tr>
          <tr v-else-if="!visibleRows.length">
            <td :colspan="columns.length + (selectionActive ? 1 : 0)" class="data-table-empty border-b border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)] px-[16px] py-[16px]">
              <div class="flex flex-col items-center justify-center gap-[8px] text-[var(--ui-color-text-3)]">
                <i class="i-carbon-data-table text-[42px] text-[var(--ui-color-text-4)]" />
                <span>{{ t('no-data') }}</span>
              </div>
            </td>
          </tr>
          <tr
            v-for="(row, index) in visibleRows"
            :key="index"
            class="group"
            @click="onRowClick(row, $event)"
          >
            <td
              v-if="selectionActive"
              class="data-table-td border-b border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)] p-0 align-middle group-hover:bg-[var(--ui-color-fill-1)]"
            >
              <div class="flex items-center px-[12px]" :class="paddingClass" @click.stop>
                <UiCheckbox
                  :model-value="isRowSelected(row)"
                  @change="onRowSelect(row, $event)"
                />
              </div>
            </td>
            <td
              v-for="column in columns"
              :key="column.key"
              class="data-table-td border-b border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)] p-0 align-middle group-hover:bg-[var(--ui-color-fill-1)]"
              :class="{ 'sticky right-0 z-10': column.fixedRight }"
            >
              <div class="data-table-cell flex items-center px-[16px]" :class="paddingClass">
                <slot :name="`cell-${column.key}`" :record="row" :index="index">
                  {{ cellValue(row, column.key) }}
                </slot>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="visibleRows.length" class="data-table-pager mt-[12px] flex items-center justify-end gap-[4px]">
      <button
        type="button"
        class="flex h-[32px] w-[32px] items-center justify-center rounded-[2px] text-[var(--ui-color-text-2)] transition-colors hover:bg-[var(--ui-color-fill-2)] disabled:cursor-not-allowed disabled:opacity-40"
        :disabled="page === 0"
        aria-label="previous page"
        @click="goToPage(page - 1)"
      >
        <i class="i-carbon-chevron-left text-[13px]" />
      </button>

      <template v-for="(item, index) in pagerItems" :key="index">
        <span v-if="item === 'ellipsis'" class="flex h-[32px] w-[32px] items-center justify-center text-[var(--ui-color-text-3)]">
          …
        </span>
        <button
          v-else
          type="button"
          class="data-table-page flex h-[32px] min-w-[32px] items-center justify-center rounded-[2px] px-[4px] text-[14px] transition-colors hover:bg-[var(--ui-color-fill-2)]"
          :class="item === page + 1 ? 'bg-[var(--ui-color-link-light-1)] font-medium text-primary' : 'text-[var(--ui-color-text-2)]'"
          :data-page="item"
          @click="goToPage(item - 1)"
        >
          {{ item }}
        </button>
      </template>

      <button
        type="button"
        class="flex h-[32px] w-[32px] items-center justify-center rounded-[2px] text-[var(--ui-color-text-2)] transition-colors hover:bg-[var(--ui-color-fill-2)] disabled:cursor-not-allowed disabled:opacity-40"
        :disabled="page >= pageCount - 1"
        aria-label="next page"
        @click="goToPage(page + 1)"
      >
        <i class="i-carbon-chevron-right text-[13px]" />
      </button>
    </div>

    <div
      v-if="popup && activeFilter"
      ref="popupElement"
      class="data-table-filter-popup fixed z-[1002] rounded-[2px] border border-[var(--ui-color-border-2)] bg-[var(--ui-color-bg-1)] shadow-[var(--ui-shadow-popup)]"
      :style="{ left: `${popup.left}px`, top: `${popup.top}px`, width: `${popupWidth}px` }"
      :data-filter-key="popup.key"
    >
      <ul class="max-h-[200px] overflow-y-auto py-[4px]">
        <li
          v-for="option in activeFilter.options"
          :key="option.value"
          class="flex h-[32px] items-center px-[12px] text-[14px]"
        >
          <label class="flex w-full cursor-pointer items-center">
            <input
              v-if="!activeFilter.multiple"
              type="radio"
              class="mr-[8px] accent-primary"
              :name="`data-table-filter-${popup.key}`"
              :value="option.value"
              :checked="draft[popup.key]?.[0] === option.value"
              @change="setDraftValue(popup.key, option.value)"
            >
            <input
              v-else
              type="checkbox"
              class="mr-[8px] accent-primary"
              :value="option.value"
              :checked="draft[popup.key]?.includes(option.value)"
              @change="toggleDraftOption(popup.key, option.value, $event)"
            >
            <span>{{ option.label }}</span>
          </label>
        </li>
      </ul>
      <div class="data-table-filter-actions flex h-[38px] items-center border-t border-[var(--ui-color-border-2)] px-[12px]">
        <button
          type="button"
          class="mr-[8px] h-[24px] rounded-[2px] bg-[var(--ui-color-fill-2)] px-[8px] text-[12px] text-[var(--ui-color-text-1)] hover:bg-[var(--ui-color-fill-3)]"
          @click="resetFilter(popup.key)"
        >
          {{ t('table.reset') }}
        </button>
        <button
          type="button"
          class="h-[24px] rounded-[2px] bg-primary px-[8px] text-[12px] text-white hover:opacity-90"
          @click="applyFilter(popup.key)"
        >
          {{ t('table.ok') }}
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.data-table-scroll::-webkit-scrollbar {
  width: 10px;
  height: 10px;
}

.data-table-scroll::-webkit-scrollbar-track {
  background: var(--ui-color-fill-1);
}

.data-table-scroll::-webkit-scrollbar-thumb {
  background: var(--ui-color-fill-4);
  border: 2px solid var(--ui-color-fill-1);
  border-radius: 6px;
}

.data-table-scroll::-webkit-scrollbar-thumb:hover {
  background: var(--ui-color-text-3);
}

.data-table-scroll::-webkit-scrollbar-corner {
  background: var(--ui-color-fill-1);
}

.data-table-mobile-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding-bottom: 10px;
}

.data-table-mobile-filter {
  display: inline-flex;
  gap: 4px;
  align-items: center;
  height: 32px;
  padding: 0 12px;
  color: var(--ui-color-text-2);
  font-size: 13px;
  background: var(--ui-color-fill-1);
  border: 1px solid var(--ui-color-border-2);
  border-radius: 16px;
}

.data-table-mobile-filter.data-table-filter-active {
  color: var(--ui-color-primary);
  background: var(--ui-color-link-light-1);
  border-color: var(--ui-color-primary);
}

.data-table-cards {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.data-table-card-empty {
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
  padding: 32px 16px;
  color: var(--ui-color-text-3);
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-border-2);
  border-radius: 8px;
}

.data-table-card-empty .i-carbon-data-table {
  color: var(--ui-color-text-4);
  font-size: 42px;
}

.data-table-card {
  padding: 12px;
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-border-2);
  border-radius: 8px;
}

.data-table-card-head {
  display: flex;
  gap: 8px;
  align-items: center;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--ui-color-border-1);
}

.data-table-card-avatar {
  flex: none;
}

.data-table-card-avatar :deep(img) {
  width: 36px;
  height: 36px;
  object-fit: cover;
  border-radius: 50%;
}

.data-table-card-primary {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  font-size: 15px;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.data-table-card-state {
  flex: none;
}

.data-table-card-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 12px;
  padding-top: 8px;
}

.data-table-card-field {
  min-width: 0;
}

.data-table-card-label {
  display: flex;
  gap: 2px;
  align-items: center;
  color: var(--ui-color-text-3);
  font-size: 12px;
  line-height: 18px;
}

.data-table-card-filter {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  color: var(--ui-color-text-3);
  background: none;
  border: 0;
}

.data-table-card-filter.data-table-filter-active {
  color: var(--ui-color-primary);
}

.data-table-card-value {
  color: var(--ui-color-text-1);
  font-size: 14px;
  line-height: 20px;
  overflow-wrap: anywhere;
}

.data-table-card-actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
  padding-top: 10px;
  margin-top: 10px;
  border-top: 1px solid var(--ui-color-border-1);
}

@media (max-width: 767.98px) {
  .data-table-pager {
    justify-content: center;
  }

  .data-table-card-actions {
    flex-wrap: wrap;
    justify-content: flex-end;
  }
}
</style>
