<script setup lang="ts">
import type { SelectOptionRecord } from './select'
import {
  Select,
  SelectContent,
  SelectEmpty,
  SelectInput,
  SelectItem,
  SelectItemIndicator,
  SelectList,
  SelectTrigger,
  SelectValue,
} from '@ui-sdk/vue/select'
import { computed, provide, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { selectKey } from './select'

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<{
  modelValue?: string | number
  placeholder?: string
  allowSearch?: boolean
  empty?: string
  options?: SelectOptionRecord[]
  inline?: boolean
}>(), {
  modelValue: undefined,
  placeholder: '',
  allowSearch: false,
  empty: '',
  options: undefined,
  inline: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string | number]
  'change': [value: string | number]
}>()

const { locale } = useI18n()

const placeholderText = computed(() => props.placeholder || (locale.value.startsWith('zh')
  ? '请选择'
  : 'Please select'))
const fillStyle = computed(() => props.inline
  ? { width: 'auto' }
  : { width: '100%' })

const registered = shallowRef<SelectOptionRecord[]>([])
const internalValue = shallowRef<string | number | null>(null)
const search = shallowRef('')

function register(record: SelectOptionRecord) {
  registered.value = [...registered.value, record]
}

function unregister(record: SelectOptionRecord) {
  registered.value = registered.value.filter(item => item !== record)
}

provide(selectKey, {
  register,
  unregister,
})

const options = computed<SelectOptionRecord[]>(() => props.options ?? registered.value)
const currentValue = computed(() => props.modelValue === undefined
  ? internalValue.value
  : props.modelValue)
const visibleOptions = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  if (!keyword)
    return options.value
  return options.value.filter(option => option.label.toLowerCase().includes(keyword))
})

function onSearchInput(event: Event) {
  search.value = (event.target as HTMLInputElement).value
}

function onOpenChange(open: boolean) {
  if (!open)
    search.value = ''
}

function itemToLabel(value: string | number) {
  return options.value.find(option => option.value === value)?.label ?? String(value)
}

function onValueChange(value: string | number | null) {
  if (value === null)
    return
  if (props.modelValue === undefined)
    internalValue.value = value
  emit('update:modelValue', value)
  emit('change', value)
}
</script>

<template>
  <Select
    v-model:query="search"
    :value="currentValue ?? null"
    :items="options"
    :placeholder="placeholderText"
    presentation="popover"
    :item-to-label="itemToLabel"
    @open-change="onOpenChange"
    @value-change="onValueChange"
  >
    <SelectTrigger v-bind="$attrs" class="ui-select" :style="fillStyle">
      <SelectValue class="ui-select-value" />
      <i class="ui-select-arrow i-carbon-chevron-down" />
    </SelectTrigger>
    <SelectContent
      class="ui-select-popup"
      side="bottom"
      align="start"
      :side-offset="4"
      :collision-padding="8"
    >
      <SelectInput
        v-if="allowSearch"
        class="ui-select-search"
        :placeholder="placeholderText"
        :aria-label="placeholderText"
        @input="onSearchInput"
      />
      <SelectList class="ui-select-list">
        <SelectItem
          v-for="option in visibleOptions"
          :key="String(option.value)"
          :value="option.value"
          :label="option.label"
          :disabled="option.disabled"
          class="ui-select-option"
        >
          <span>{{ option.label }}</span>
          <SelectItemIndicator>
            <i class="i-carbon-checkmark" />
          </SelectItemIndicator>
        </SelectItem>
      </SelectList>
      <SelectEmpty v-if="!visibleOptions.length" class="ui-select-empty">
        {{ empty }}
      </SelectEmpty>
    </SelectContent>
  </Select>
  <div class="ui-select-registry" aria-hidden="true">
    <slot />
  </div>
</template>
