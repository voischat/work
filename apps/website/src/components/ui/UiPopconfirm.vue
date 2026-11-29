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
      class="ui-popconfirm" :class="[`ui-popconfirm-${type}`]"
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

<style scoped>
.ui-popconfirm {
  box-sizing: border-box;
  max-width: 280px;
  padding: 12px 16px;
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-md);
  box-shadow: var(--ui-shadow-popup);
}

.ui-popconfirm-content {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  margin: 0;
  color: var(--ui-color-text-1);
  font-size: 14px;
  font-weight: 400;
  line-height: 22px;
}

.ui-popconfirm-icon {
  flex: none;
  margin-top: 3px;
  color: var(--ui-color-warning);
  font-size: 16px;
}

.ui-popconfirm-danger .ui-popconfirm-icon {
  color: var(--ui-color-danger);
}

.ui-popconfirm-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 12px;
}

@media (max-width: 767.98px) {
  .ui-popconfirm {
    max-width: calc(100vw - 24px);
  }
}
</style>
