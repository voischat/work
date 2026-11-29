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

<style scoped>
.ui-select {
  display: inline-flex;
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
  transition: background-color 0.1s cubic-bezier(0, 0, 1, 1), border-color 0.1s cubic-bezier(0, 0, 1, 1);
}

.ui-select:hover {
  background: var(--ui-color-fill-3);
}

.ui-select[data-open] {
  background: var(--ui-color-bg-2);
  border-color: var(--ui-color-primary);
}

.ui-select[data-placeholder] .ui-select-value {
  color: var(--ui-color-text-3);
}

.ui-select-value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-select-arrow {
  flex: none;
  margin-left: 8px;
  color: var(--ui-color-text-3);
  font-size: 12px;
  transition: transform 0.2s ease;
}

.ui-select[data-open] .ui-select-arrow {
  transform: rotate(180deg);
}

.ui-select-popup {
  box-sizing: border-box;
  max-height: 260px;
  padding: 4px 0;
  overflow: hidden;
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-fill-3);
  border-radius: var(--ui-radius-md);
  box-shadow: 0 4px 10px rgb(0 0 0 / 10%);
  min-width: var(--anchor-width, 120px);
}

.ui-select-search {
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 12px;
  font-family: inherit;
  font-size: 14px;
  background: none;
  border: 0;
  border-bottom: 1px solid var(--ui-color-fill-2);
  outline: none;
}

.ui-select-list {
  max-height: 220px;
  overflow-y: auto;
}

.ui-select-option {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  width: 100%;
  height: 32px;
  padding: 0 12px;
  color: var(--ui-color-text-1);
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.ui-select-option[data-highlighted] {
  background: var(--ui-color-fill-2);
}

.ui-select-option[data-selected] {
  color: var(--ui-color-primary);
  font-weight: 500;
  background: var(--ui-color-fill-1);
}

.ui-select-option[data-disabled] {
  color: var(--ui-color-text-4);
  cursor: not-allowed;
}

.ui-select-empty {
  padding: 10px 12px;
  color: var(--ui-color-text-3);
  font-size: 14px;
  text-align: center;
}

.ui-select-registry {
  display: none;
}

@media (max-width: 767.98px) {
  .ui-select {
    height: 36px;
  }

  .ui-select-popup {
    max-height: 50dvh;
  }

  .ui-select-list {
    max-height: calc(50dvh - 36px);
  }
}
</style>
