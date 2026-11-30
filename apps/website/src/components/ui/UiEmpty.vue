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
