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
  <UiBreadcrumb class="container-breadcrumb">
    <UiBreadcrumbItem>
      <i class="i-carbon-apps" />
    </UiBreadcrumbItem>
    <UiBreadcrumbItem v-for="item in items" :key="item">
      {{ t(item) }}
    </UiBreadcrumbItem>
  </UiBreadcrumb>
</template>

<style scoped>
  .container-breadcrumb {
  margin: 16px 0;
}

.container-breadcrumb :deep(.ui-breadcrumb-item) {
  color: var(--ui-color-text-3);
}

.container-breadcrumb :deep(.ui-breadcrumb-item:last-child) {
  color: var(--ui-color-text-2);
}
</style>
