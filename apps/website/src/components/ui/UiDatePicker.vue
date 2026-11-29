<script setup lang="ts">
import { computed, onUnmounted, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'

const props = withDefaults(defineProps<{
  modelValue?: string
  placeholder?: string
  disabledDate?: (date: Date) => boolean
}>(), {
  modelValue: '',
  placeholder: '',
  disabledDate: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'change': [value: string]
}>()

const { locale } = useI18n()
const open = shallowRef(false)

function parse(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match)
    return undefined
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

function format(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

const view = shallowRef(parse(props.modelValue) ?? new Date())
const selected = computed(() => parse(props.modelValue))
const monthLabel = computed(() => {
  const year = view.value.getFullYear()
  const month = view.value.getMonth() + 1
  return locale.value.startsWith('zh')
    ? `${year}年${month}月`
    : `${year}-${String(month).padStart(2, '0')}`
})

const weekdays = computed(() => locale.value.startsWith('zh')
  ? ['一', '二', '三', '四', '五', '六', '日']
  : [
      'Mo',
      'Tu',
      'We',
      'Th',
      'Fr',
      'Sa',
      'Su',
    ])

const days = computed(() => {
  const first = new Date(view.value.getFullYear(), view.value.getMonth(), 1)
  const offset = (first.getDay() + 6) % 7
  const start = new Date(first)
  start.setDate(first.getDate() - offset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return {
      date,
      inMonth: date.getMonth() === view.value.getMonth(),
      selected: selected.value?.getTime() === date.getTime(),
      today: format(new Date()) === format(date),
      disabled: props.disabledDate?.(date) ?? false,
    }
  })
})

function shiftMonth(delta: number) {
  view.value = new Date(view.value.getFullYear(), view.value.getMonth() + delta, 1)
}

function choose(date: Date) {
  const value = format(date)
  emit('update:modelValue', value)
  emit('change', value)
  open.value = false
}

watch(() => props.modelValue, (value) => {
  const date = parse(value)
  if (date)
    view.value = date
})

let stopClick: (() => void) | undefined

function onDocumentPointerDown(event: MouseEvent) {
  if (!open.value)
    return
  const root = (event.target as HTMLElement).closest?.('.ui-date-picker')
  if (root)
    return
  open.value = false
}

function bind() {
  document.addEventListener('mousedown', onDocumentPointerDown, true)
  stopClick = () => document.removeEventListener('mousedown', onDocumentPointerDown, true)
}

bind()
onUnmounted(() => stopClick?.())
</script>

<template>
  <span class="ui-date-picker">
    <span class="ui-date-trigger" :class="[open && 'ui-date-trigger-open']" @click="open = !open">
      <span v-if="modelValue" class="ui-date-value">{{ modelValue }}</span>
      <span v-else class="ui-date-placeholder">{{ placeholder }}</span>
      <i class="ui-date-icon i-carbon-calendar" />
    </span>
    <div v-if="open" class="ui-date-popup">
      <div class="ui-date-header">
        <button type="button" class="ui-date-nav" @click="shiftMonth(-1)">
          <i class="i-carbon-chevron-left" />
        </button>
        <span class="ui-date-month">{{ monthLabel }}</span>
        <button type="button" class="ui-date-nav" @click="shiftMonth(1)">
          <i class="i-carbon-chevron-right" />
        </button>
      </div>
      <div class="ui-date-weekdays">
        <span v-for="day in weekdays" :key="day">{{ day }}</span>
      </div>
      <div class="ui-date-days">
        <button
          v-for="cell in days" :key="cell.date.getTime()"
          type="button"
          class="ui-date-day" :class="[
            !cell.inMonth && 'ui-date-day-outside',
            cell.selected && 'ui-date-day-selected',
            cell.today && 'ui-date-day-today',
          ]"
          :disabled="cell.disabled"
          @click="choose(cell.date)"
        >
          {{ cell.date.getDate() }}
        </button>
      </div>
    </div>
  </span>
</template>

<style scoped>
.ui-date-picker {
  position: relative;
  display: inline-flex;
  width: 100%;
}

.ui-date-trigger {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 12px;
  color: var(--ui-color-text-1);
  font-size: 14px;
  background: var(--ui-color-fill-2);
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-date-trigger:hover {
  background: var(--ui-color-fill-3);
}

.ui-date-trigger-open {
  background: var(--ui-color-bg-2);
  border-color: var(--ui-color-primary);
}

.ui-date-value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-date-placeholder {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ui-color-text-3);
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-date-icon {
  flex: none;
  margin-left: 8px;
  color: var(--ui-color-text-3);
  font-size: 16px;
}

.ui-date-popup {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 1100;
  box-sizing: border-box;
  width: 280px;
  padding: 12px;
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-md);
  box-shadow: var(--ui-shadow-popup);
}

.ui-date-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.ui-date-nav {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--ui-color-text-2);
  background: none;
  border: 0;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-date-nav:hover {
  background: var(--ui-color-fill-2);
}

.ui-date-month {
  color: var(--ui-color-text-1);
  font-size: 14px;
  font-weight: 500;
}

.ui-date-weekdays {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-bottom: 4px;
  color: var(--ui-color-text-3);
  font-size: 12px;
  text-align: center;
}

.ui-date-days {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.ui-date-day {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 32px;
  color: var(--ui-color-text-1);
  font-family: inherit;
  font-size: 14px;
  background: none;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-date-day:hover {
  background: var(--ui-color-fill-2);
}

.ui-date-day-outside {
  color: var(--ui-color-text-4);
}

.ui-date-day-today {
  border-color: var(--ui-color-primary);
}

.ui-date-day-selected {
  color: #fff;
  background: var(--ui-color-primary);
}

.ui-date-day-selected:hover {
  background: var(--ui-color-primary-hover);
}

.ui-date-day:disabled {
  color: var(--ui-color-text-4);
  background: none;
  cursor: not-allowed;
}

@media (max-width: 767.98px) {
  .ui-date-trigger {
    height: 36px;
  }

  .ui-date-popup {
    width: min(280px, calc(100vw - 24px));
  }
}
</style>
