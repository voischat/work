<script lang="ts" setup>
import type { PropType } from 'vue'
import { useI18n } from 'vue-i18n'

defineProps({
  items: {
    type: Array as PropType<string[]>,
    default() {
      return []
    },
  },
})

const { t } = useI18n()
</script>

<template>
  <a-breadcrumb class="container-breadcrumb">
    <a-breadcrumb-item>
      <i class="i-carbon-apps" />
    </a-breadcrumb-item>
    <a-breadcrumb-item v-for="item in items" :key="item">
      {{ t(item) }}
    </a-breadcrumb-item>
  </a-breadcrumb>
</template>

<style scoped lang="less">
  .container-breadcrumb {
  margin: 16px 0;
  :deep(.arco-breadcrumb-item) {
    color: var(--ui-color-text-3);
    &:last-child {
      color: var(--ui-color-text-2);
    }
  }
}
</style>
