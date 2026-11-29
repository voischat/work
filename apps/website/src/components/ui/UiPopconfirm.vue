<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { useI18n } from 'vue-i18n'
import UiButton from './UiButton.vue'
import UiTrigger from './UiTrigger.vue'

withDefaults(defineProps<{
  content?: string
  type?: 'normal' | 'warning' | 'danger'
}>(), {
  content: '',
  type: 'warning',
})

const emit = defineEmits<{
  ok: []
}>()

const { locale } = useI18n()
const open = shallowRef(false)

const okText = computed(() => locale.value.startsWith('zh')
  ? '确定'
  : 'OK')
const cancelText = computed(() => locale.value.startsWith('zh')
  ? '取消'
  : 'Cancel')

function cancel() {
  open.value = false
}

function confirm() {
  open.value = false
  emit('ok')
}
</script>

<template>
  <UiTrigger v-model:popup-visible="open" trigger="click" position="top" :popup-translate="[0, -8]">
    <slot />
    <template #content>
      <div class="ui-popconfirm" :class="[`ui-popconfirm-${type}`]">
        <div class="ui-popconfirm-content">
          <i v-if="type !== 'normal'" class="ui-popconfirm-icon i-carbon-warning-alt" />
          <span>{{ content }}</span>
        </div>
        <div class="ui-popconfirm-footer">
          <UiButton size="mini" @click="cancel">
            {{ cancelText }}
          </UiButton>
          <UiButton size="mini" variant="primary" @click="confirm">
            {{ okText }}
          </UiButton>
        </div>
      </div>
    </template>
  </UiTrigger>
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
  color: var(--ui-color-text-1);
  font-size: 14px;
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
