<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

const props = defineProps<{
  description?: string
}>()

const { locale } = useI18n()
const text = computed(() => props.description ?? (locale.value.startsWith('zh')
  ? '暂无数据'
  : 'No data'))
</script>

<template>
  <div class="ui-empty">
    <i class="ui-empty-icon i-carbon-data-table" />
    <div class="ui-empty-description">
      {{ text }}
    </div>
  </div>
</template>

<style scoped>
.ui-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  color: var(--ui-color-text-3);
}

.ui-empty-icon {
  width: 48px;
  height: 48px;
  color: var(--ui-color-text-4);
}

.ui-empty-description {
  margin-top: 8px;
  font-size: 14px;
}
</style>
