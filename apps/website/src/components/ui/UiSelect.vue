<script setup lang="ts">
import type { SelectOptionRecord } from './select'
import { computed, nextTick, onMounted, onUnmounted, provide, shallowRef, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { selectKey } from './select'
import UiTrigger from './UiTrigger.vue'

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
  ? undefined
  : { width: '100%' })

const open = shallowRef(false)
const search = shallowRef('')
const popupWidth = shallowRef('120px')
const viewRef = useTemplateRef<HTMLElement>('viewRef')
const registered = shallowRef<SelectOptionRecord[]>([])

function register(record: SelectOptionRecord) {
  registered.value = [...registered.value, record]
}

function unregister(record: SelectOptionRecord) {
  registered.value = registered.value.filter(item => item !== record)
}

function select(value: string | number) {
  emit('update:modelValue', value)
  emit('change', value)
  open.value = false
  search.value = ''
}

function isSelected(value: string | number) {
  return props.modelValue === value
}

provide(selectKey, {
  register,
  unregister,
  select,
  isSelected,
})

const options = computed<SelectOptionRecord[]>(() => props.options ?? registered.value)
const selectedLabel = computed(() => options.value.find(option => option.value === props.modelValue)?.label ?? '')
const filtered = computed(() => {
  const keyword = search.value.trim().toLowerCase()
  if (!keyword)
    return options.value
  return options.value.filter(option => option.label.toLowerCase().includes(keyword))
})

function choose(option: SelectOptionRecord) {
  if (option.disabled)
    return
  select(option.value)
}

function measure() {
  if (viewRef.value)
    popupWidth.value = `${viewRef.value.offsetWidth}px`
}

watch(open, (value) => {
  if (value)
    nextTick(measure)
  else
    search.value = ''
})

let stopClick: (() => void) | undefined

function onDocumentPointerDown(event: MouseEvent) {
  if (!open.value)
    return
  const target = event.target as Node
  if (viewRef.value?.contains(target) || (target as HTMLElement).closest?.('.ui-select-popup'))
    return
  open.value = false
}

onMounted(() => {
  document.addEventListener('mousedown', onDocumentPointerDown, true)
  stopClick = () => document.removeEventListener('mousedown', onDocumentPointerDown, true)
})

onUnmounted(() => stopClick?.())
</script>

<template>
  <UiTrigger v-model:popup-visible="open" trigger="click" position="bl" :popup-translate="[0, 4]" block :style="fillStyle">
    <span ref="viewRef" class="ui-select" :class="[open && 'ui-select-open']">
      <span v-if="selectedLabel" class="ui-select-value">{{ selectedLabel }}</span>
      <span v-else class="ui-select-placeholder">{{ placeholderText }}</span>
      <i class="ui-select-arrow i-carbon-chevron-down" />
    </span>
    <template #content>
      <div class="ui-select-popup" :style="{ minWidth: popupWidth }">
        <input
          v-if="allowSearch"
          v-model="search"
          class="ui-select-search"
          :placeholder="placeholderText"
          @click.stop
        >
        <div class="ui-select-list">
          <button
            v-for="option in filtered" :key="(String(option.value))"
            type="button"
            class="ui-select-option" :class="[option.value === modelValue && 'ui-select-option-selected']"
            :disabled="option.disabled"
            @click="choose(option)"
          >
            <span>{{ option.label }}</span>
            <i v-if="option.value === modelValue" class="i-carbon-checkmark" />
          </button>
          <div v-if="!filtered.length" class="ui-select-empty">
            {{ empty }}
          </div>
        </div>
      </div>
    </template>
  </UiTrigger>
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
  font-size: 14px;
  background: var(--ui-color-fill-2);
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
  transition: background-color 0.1s cubic-bezier(0, 0, 1, 1), border-color 0.1s cubic-bezier(0, 0, 1, 1);
}

.ui-select:hover {
  background: var(--ui-color-fill-3);
}

.ui-select-open {
  background: var(--ui-color-bg-2);
  border-color: var(--ui-color-primary);
}

.ui-select-value {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-select-placeholder {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  color: var(--ui-color-text-3);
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

.ui-select-open .ui-select-arrow {
  transform: rotate(180deg);
}

.ui-select-popup {
  box-sizing: border-box;
  max-height: 260px;
  padding: 4px 0;
  overflow-y: auto;
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-fill-3);
  border-radius: var(--ui-radius-md);
  box-shadow: 0 4px 10px rgb(0 0 0 / 10%);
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

.ui-select-option:hover {
  background: var(--ui-color-fill-2);
}

.ui-select-option-selected {
  color: var(--ui-color-primary);
  font-weight: 500;
  background: var(--ui-color-fill-1);
}

.ui-select-option:disabled {
  color: var(--ui-color-text-4);
  cursor: not-allowed;
}

.ui-select-empty {
  padding: 10px 12px;
  color: var(--ui-color-text-3);
  font-size: 14px;
  text-align: center;
}

@media (max-width: 767.98px) {
  .ui-select {
    height: 36px;
  }

  .ui-select-popup {
    max-height: 50dvh;
  }
}
</style>
