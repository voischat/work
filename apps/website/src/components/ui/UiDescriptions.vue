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

const sizeClass = computed(() => ({
  small: 'ui-descriptions-small',
  medium: 'ui-descriptions-medium',
  large: 'ui-descriptions-large',
} as Record<string, string>)[props.size] ?? 'ui-descriptions-medium')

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
  <div class="ui-descriptions" :class="[sizeClass, bordered && 'ui-descriptions-bordered']">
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
