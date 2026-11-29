<script setup lang="ts">
import { computed, onUnmounted, shallowRef, useTemplateRef } from 'vue'
import UiInput from './UiInput.vue'

const props = withDefaults(defineProps<{
  modelValue?: string | number
  data?: string[]
  placeholder?: string
  clearable?: boolean
}>(), {
  modelValue: '',
  data: () => [],
  placeholder: '',
  clearable: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'select': [value: string]
}>()

const open = shallowRef(false)
const rootRef = useTemplateRef<HTMLElement>('rootRef')
const value = computed(() => String(props.modelValue ?? ''))

const filtered = computed(() => {
  const keyword = value.value.trim().toLowerCase()
  if (!keyword)
    return props.data
  return props.data.filter(item => item.toLowerCase().includes(keyword))
})

function onInput(next: string) {
  emit('update:modelValue', next)
  open.value = true
}

function choose(item: string) {
  emit('update:modelValue', item)
  emit('select', item)
  open.value = false
}

let stopClick: (() => void) | undefined

function onDocumentPointerDown(event: MouseEvent) {
  if (!open.value)
    return
  if (rootRef.value?.contains(event.target as Node))
    return
  open.value = false
}

function onFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (next && rootRef.value?.contains(next))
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
  <span ref="rootRef" class="ui-autocomplete" @focusout="onFocusOut">
    <UiInput
      :model-value="modelValue"
      :placeholder="placeholder"
      :clearable="clearable"
      @update:model-value="onInput"
      @focusin="open = true"
    />
    <div v-if="open && filtered.length" class="ui-autocomplete-popup">
      <button
        v-for="item in filtered" :key="item"
        type="button"
        class="ui-autocomplete-option"
        @mousedown.prevent
        @click="choose(item)"
      >
        <slot name="option" :data="{ label: item }">
          {{ item }}
        </slot>
      </button>
    </div>
  </span>
</template>

<style scoped>
.ui-autocomplete {
  position: relative;
  display: block;
  width: 100%;
}

.ui-autocomplete-popup {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  left: 0;
  z-index: 1100;
  max-height: 240px;
  padding: 4px 0;
  overflow-y: auto;
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-fill-3);
  border-radius: var(--ui-radius-md);
  box-shadow: 0 4px 10px rgb(0 0 0 / 10%);
}

.ui-autocomplete-option {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  padding: 6px 12px;
  color: var(--ui-color-text-1);
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}

.ui-autocomplete-option:hover {
  background: var(--ui-color-fill-2);
}
</style>
