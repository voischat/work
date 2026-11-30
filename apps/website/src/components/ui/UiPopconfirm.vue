<script setup lang="ts">
import type { UiButtonProps } from './button'
import { Popover, PopoverClose, PopoverContent, PopoverTitle, PopoverTrigger } from '@ui-sdk/vue/popover'
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from './UiButton.vue'

withDefaults(defineProps<{
  content?: string
  type?: 'normal' | 'warning' | 'danger'
  triggerVariant?: UiButtonProps['variant']
  triggerIntent?: UiButtonProps['intent']
  triggerSize?: UiButtonProps['size']
  triggerLoading?: boolean
  triggerClass?: string
}>(), {
  content: '',
  type: 'warning',
  triggerVariant: 'primary',
  triggerIntent: 'normal',
  triggerSize: 'medium',
  triggerLoading: false,
  triggerClass: '',
})

const emit = defineEmits<{
  ok: []
}>()

const { locale } = useI18n()

const typeClass: Record<'normal' | 'warning' | 'danger', string> = {
  normal: 'ui-popconfirm-normal',
  warning: 'ui-popconfirm-warning',
  danger: 'ui-popconfirm-danger',
}

const okText = computed(() => locale.value.startsWith('zh')
  ? '确定'
  : 'OK')
const cancelText = computed(() => locale.value.startsWith('zh')
  ? '取消'
  : 'Cancel')

function confirm() {
  emit('ok')
}
</script>

<template>
  <Popover>
    <PopoverTrigger>
      <template #render="{ props }">
        <UiButton
          v-bind="props"
          :variant="triggerVariant"
          :intent="triggerIntent"
          :size="triggerSize"
          :loading="triggerLoading"
          :class="triggerClass"
        >
          <slot />
        </UiButton>
      </template>
    </PopoverTrigger>
    <PopoverContent
      class="ui-popconfirm" :class="typeClass[type]"
      side="top"
      align="center"
      :side-offset="8"
      :aria-label="content"
    >
      <PopoverTitle class="ui-popconfirm-content">
        <i v-if="type !== 'normal'" class="ui-popconfirm-icon i-carbon-warning-alt" />
        <span>{{ content }}</span>
      </PopoverTitle>
      <div class="ui-popconfirm-footer">
        <PopoverClose>
          <template #render="{ props }">
            <UiButton v-bind="props" size="mini">
              {{ cancelText }}
            </UiButton>
          </template>
        </PopoverClose>
        <PopoverClose>
          <template #render="{ props }">
            <UiButton v-bind="props" size="mini" variant="primary" @click="confirm">
              {{ okText }}
            </UiButton>
          </template>
        </PopoverClose>
      </div>
    </PopoverContent>
  </Popover>
</template>
