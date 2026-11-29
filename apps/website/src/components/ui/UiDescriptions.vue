<script setup lang="ts">
import { useMediaQuery } from '@vueuse/core'
import { computed } from 'vue'

interface DescriptionItem {
  label: string
  value: string | number
}

const props = withDefaults(defineProps<{
  data: DescriptionItem[]
  column?: number
  bordered?: boolean
  title?: string
  size?: 'small' | 'medium' | 'large'
}>(), {
  column: 3,
  bordered: false,
  title: undefined,
  size: 'medium',
})

const isMobile = useMediaQuery('(max-width: 767.98px)')

const rows = computed(() => {
  const chunkSize = isMobile.value
    ? 1
    : Math.max(1, props.column)
  const result: DescriptionItem[][] = []
  for (let i = 0; i < props.data.length; i += chunkSize)
    result.push(props.data.slice(i, i + chunkSize))
  return result
})
</script>

<template>
  <div class="ui-descriptions" :class="[`ui-descriptions-${size}`, bordered && 'ui-descriptions-bordered']">
    <div v-if="title" class="ui-descriptions-title">
      {{ title }}
    </div>
    <table class="ui-descriptions-table">
      <tbody>
        <tr v-for="(row, rowIndex) in rows" :key="rowIndex" class="ui-descriptions-row">
          <template v-for="(item, itemIndex) in row" :key="itemIndex">
            <th class="ui-descriptions-label">
              {{ item.label }}
            </th>
            <td class="ui-descriptions-value">
              {{ item.value }}
            </td>
          </template>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.ui-descriptions {
  font-size: 14px;
}

.ui-descriptions-title {
  margin-bottom: 16px;
  color: var(--ui-color-text-1);
  font-size: 16px;
  font-weight: 500;
  line-height: 1.5715;
}

.ui-descriptions-table {
  width: 100%;
  border-collapse: collapse;
}

.ui-descriptions-label,
.ui-descriptions-value {
  padding: 0 4px 12px 0;
  font-size: 14px;
  line-height: 1.5715;
  text-align: left;
}

.ui-descriptions-label {
  width: 1px;
  color: var(--ui-color-text-3);
  font-weight: 500;
  white-space: nowrap;
}

.ui-descriptions-value {
  color: var(--ui-color-text-1);
  font-weight: 400;
  word-break: break-word;
  white-space: pre-wrap;
}

.ui-descriptions-bordered .ui-descriptions-table {
  overflow: hidden;
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-md);
}

.ui-descriptions-bordered .ui-descriptions-row:not(:last-child) {
  border-bottom: 1px solid var(--ui-color-border-2);
}

.ui-descriptions-bordered .ui-descriptions-label,
.ui-descriptions-bordered .ui-descriptions-value {
  padding: 7px 20px;
  border-right: 1px solid var(--ui-color-border-2);
}

.ui-descriptions-bordered .ui-descriptions-label {
  background: var(--ui-color-fill-1);
}

.ui-descriptions-bordered .ui-descriptions-label:last-of-type,
.ui-descriptions-bordered .ui-descriptions-value:last-child {
  border-right: none;
}

.ui-descriptions-large .ui-descriptions-title {
  margin-bottom: 20px;
}

.ui-descriptions-large .ui-descriptions-label,
.ui-descriptions-large .ui-descriptions-value {
  padding: 9px 20px;
}
</style>
