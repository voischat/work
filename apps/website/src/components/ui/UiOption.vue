<script setup lang="ts">
import type { SelectOptionRecord } from './select'
import { inject, onUnmounted, watch } from 'vue'
import { selectKey } from './select'

const props = withDefaults(defineProps<{
  value: string | number
  label: string
  disabled?: boolean
}>(), {
  disabled: false,
})

const select = inject(selectKey, undefined)
const record: SelectOptionRecord = { value: props.value, label: props.label, disabled: props.disabled }

select?.register(record)

watch(() => props.value, (value) => {
  record.value = value
})
watch(() => props.label, (label) => {
  record.label = label
})
watch(() => props.disabled, (disabled) => {
  record.disabled = disabled
})

onUnmounted(() => select?.unregister(record))
</script>

<template>
  <span class="ui-option" />
</template>

<style scoped>
.ui-option {
  display: none;
}
</style>
