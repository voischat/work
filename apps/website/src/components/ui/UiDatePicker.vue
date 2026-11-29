<script setup lang="ts">
import {
  CalendarDay,
  CalendarGrid,
  CalendarHeading,
  CalendarNext,
  CalendarPrevious,
  CalendarWeekday,
  CalendarWeekdays,
  CalendarWeeks,
  DatePicker,
  DatePickerContent,
  DatePickerTrigger,
} from '@ui-sdk/vue/date-picker'
import { computed } from 'vue'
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

const weekdayLabels = computed(() => locale.value.startsWith('zh')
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

function toDate(iso: string) {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year!, month! - 1, day!)
}

const unavailable = computed(() => {
  if (!props.disabledDate)
    return undefined
  return (iso: string) => props.disabledDate!(toDate(iso))
})

function onValueChange(value: string | string[] | null) {
  if (Array.isArray(value))
    return
  const next = value ?? ''
  emit('update:modelValue', next)
  emit('change', next)
}
</script>

<template>
  <DatePicker
    :value="modelValue || null"
    :unavailable="unavailable"
    :locale="locale"
    :week-starts-on="1"
    fixed-weeks
    show-outside-days
    presentation="popover"
    class="ui-date-picker"
    @value-change="onValueChange"
  >
    <DatePickerTrigger class="ui-date-trigger">
      <span v-if="modelValue" class="ui-date-value">{{ modelValue }}</span>
      <span v-else class="ui-date-placeholder">{{ placeholder }}</span>
      <i class="ui-date-icon i-carbon-calendar" />
    </DatePickerTrigger>
    <DatePickerContent class="ui-date-popup" side="bottom" align="start" :side-offset="4">
      <div class="ui-date-header">
        <CalendarPrevious class="ui-date-nav">
          <i class="i-carbon-chevron-left" />
        </CalendarPrevious>
        <CalendarHeading class="ui-date-month" />
        <CalendarNext class="ui-date-nav">
          <i class="i-carbon-chevron-right" />
        </CalendarNext>
      </div>
      <CalendarGrid class="ui-date-grid">
        <CalendarWeekdays v-slot="{ index }">
          <CalendarWeekday v-slot="{ state }" :index="index" class="ui-date-weekday">
            {{ weekdayLabels[index] ?? state.label }}
          </CalendarWeekday>
        </CalendarWeekdays>
        <CalendarWeeks v-slot="{ cell }">
          <CalendarDay v-slot="{ state }" :value="cell.date" class="ui-date-day">
            <span class="ui-date-day-label">{{ Number(state.date.slice(-2)) }}</span>
          </CalendarDay>
        </CalendarWeeks>
      </CalendarGrid>
    </DatePickerContent>
  </DatePicker>
</template>

<style>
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
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  background: var(--ui-color-fill-2);
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-date-trigger:hover {
  background: var(--ui-color-fill-3);
}

.ui-date-trigger[data-open] {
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

.ui-date-nav[data-disabled] {
  color: var(--ui-color-text-4);
  cursor: not-allowed;
}

.ui-date-month {
  color: var(--ui-color-text-1);
  font-size: 14px;
  font-weight: 500;
}

.ui-date-grid {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}

.ui-date-weekday {
  width: 14.2857%;
  height: 24px;
  padding: 0;
  color: var(--ui-color-text-3);
  font-size: 12px;
  font-weight: 400;
  text-align: center;
}

.ui-date-day {
  height: 32px;
  padding: 0;
  color: var(--ui-color-text-1);
  font-family: inherit;
  font-size: 14px;
  text-align: center;
  vertical-align: middle;
}

.ui-date-day-label {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-date-day:not([data-disabled]):hover .ui-date-day-label {
  background: var(--ui-color-fill-2);
}

.ui-date-day[data-outside] .ui-date-day-label {
  color: var(--ui-color-text-4);
}

.ui-date-day[data-today]:not([data-selected]) .ui-date-day-label {
  border-color: var(--ui-color-primary);
}

.ui-date-day[data-selected] .ui-date-day-label {
  color: #fff;
  background: var(--ui-color-primary);
}

.ui-date-day[data-selected]:hover .ui-date-day-label {
  background: var(--ui-color-primary-hover);
}

.ui-date-day[data-disabled] .ui-date-day-label {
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
