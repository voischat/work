<script setup lang="ts">
import { shallowRef } from 'vue'
import UiInput from './UiInput.vue'

withDefaults(defineProps<{
  modelValue?: string | number
  placeholder?: string
  disabled?: boolean
  clearable?: boolean
  maxlength?: number
  showWordLimit?: boolean
  autocomplete?: string
}>(), {
  modelValue: '',
  autocomplete: 'current-password',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'input': [value: string]
  'change': [value: string]
}>()

const visible = shallowRef(false)
</script>

<template>
  <UiInput
    :model-value="modelValue"
    :placeholder="placeholder"
    :type="visible ? 'text' : 'password'"
    :disabled="disabled"
    :clearable="clearable"
    :maxlength="maxlength"
    :show-word-limit="showWordLimit"
    :autocomplete="autocomplete"
    @update:model-value="emit('update:modelValue', $event)"
    @input="emit('input', $event)"
    @change="emit('change', $event)"
  >
    <template v-if="$slots.prefix" #prefix>
      <slot name="prefix" />
    </template>
    <template #suffix>
      <span
        class="ui-input-password-toggle"
        :class="visible ? 'i-carbon-view-off' : 'i-carbon-view'"
        @mousedown.prevent
        @click="visible = !visible"
      />
      <slot name="suffix" />
    </template>
  </UiInput>
</template>

<style scoped>
.ui-input-password-toggle {
  color: var(--ui-color-text-2);
  font-size: 16px;
  cursor: pointer;
}
</style>
