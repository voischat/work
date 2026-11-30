<script setup lang="ts">
import { Radio, RadioIndicator } from '@ui-sdk/vue/radio'
import { computed, inject, onUnmounted } from 'vue'
import { radioKey } from './radio'

const props = withDefaults(defineProps<{
  value: string | number
  disabled?: boolean
}>(), {
  disabled: false,
})

const radio = inject(radioKey, undefined)
const checked = computed(() => radio?.value.value === props.value)
const isButton = computed(() => radio?.type.value === 'button')

radio?.registerValue(props.value)
onUnmounted(() => radio?.unregisterValue(props.value))
</script>

<template>
  <Radio
    :value="String(value)"
    :disabled="disabled"
    class="ui-radio" :class="[
      isButton && 'ui-radio-button',
      checked && 'ui-radio-checked',
      disabled && 'ui-radio-disabled',
    ]"
  >
    <RadioIndicator
      v-if="!isButton"
      keep-mounted
      class="ui-radio-icon" :class="[checked && 'ui-radio-icon-checked']"
    />
    <span :class="isButton ? 'ui-radio-button-content' : 'ui-radio-label'">
      <slot />
    </span>
  </Radio>
</template>
