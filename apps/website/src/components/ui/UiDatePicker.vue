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
