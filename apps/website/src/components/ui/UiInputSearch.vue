<script setup lang="ts">
import UiInput from './UiInput.vue'

withDefaults(defineProps<{
  modelValue?: string | number
  placeholder?: string
  disabled?: boolean
  clearable?: boolean
}>(), {
  modelValue: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'input': [value: string]
  'change': [value: string]
}>()
</script>

<template>
  <UiInput
    :model-value="modelValue"
    :placeholder="placeholder"
    :disabled="disabled"
    :clearable="clearable"
    @update:model-value="emit('update:modelValue', $event)"
    @input="emit('input', $event)"
    @change="emit('change', $event)"
  >
    <template #suffix>
      <span class="ui-input-search-icon i-carbon-search" />
    </template>
  </UiInput>
</template>

<style scoped>
.ui-input-search-icon {
  color: var(--ui-color-text-3);
  font-size: 16px;
}
</style>
