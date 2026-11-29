<script setup lang="ts">
import {
  Autocomplete,
  AutocompleteClear,
  AutocompleteContent,
  AutocompleteInput,
  AutocompleteItem,
  AutocompleteList,
} from '@ui-sdk/vue/autocomplete'
import { computed, shallowRef, useTemplateRef } from 'vue'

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

const value = computed(() => String(props.modelValue ?? ''))
const open = shallowRef(false)
const anchorRef = useTemplateRef<HTMLElement>('anchorRef')
const visibleData = computed(() => {
  const keyword = value.value.trim().toLowerCase()
  if (!keyword)
    return props.data
  return props.data.filter(item => item.toLowerCase().includes(keyword))
})

function onValueChange(next: string, details: { reason: string }) {
  emit('update:modelValue', next)
  if (details.reason === 'item-press')
    emit('select', next)
}

function onOpenChange(next: boolean) {
  open.value = next
}
</script>

<template>
  <div class="ui-autocomplete">
    <Autocomplete
      :value="value"
      :items="data"
      open-on-focus
      filter="contains"
      @value-change="onValueChange"
      @open-change="onOpenChange"
    >
      <span ref="anchorRef" class="ui-input ui-input-medium" :class="{ 'ui-input-focused': open }">
        <AutocompleteInput
          class="ui-input-inner"
          :placeholder="placeholder"
          :aria-label="placeholder"
        />
        <AutocompleteClear v-if="clearable" class="ui-input-clear" aria-label="Clear">
          <i class="i-carbon-close-filled" />
        </AutocompleteClear>
      </span>
      <AutocompleteContent v-if="visibleData.length" class="ui-autocomplete-popup" :anchor="anchorRef" :side-offset="4">
        <AutocompleteList>
          <AutocompleteItem
            v-for="item in visibleData"
            :key="item"
            :value="item"
            class="ui-autocomplete-option"
          >
            <slot name="option" :data="{ label: item }">
              {{ item }}
            </slot>
          </AutocompleteItem>
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  </div>
</template>

<style>
.ui-autocomplete {
  display: block;
  width: 100%;
}

.ui-autocomplete .ui-input:focus-within {
  background: var(--ui-color-bg-2);
  border-color: var(--ui-color-primary);
}

.ui-autocomplete-popup {
  box-sizing: border-box;
  min-width: calc(var(--anchor-width, 200px) + 24px);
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

.ui-autocomplete-option[data-highlighted] {
  background: var(--ui-color-fill-2);
}
</style>
