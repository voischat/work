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
