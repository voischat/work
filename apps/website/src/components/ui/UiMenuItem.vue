<script setup lang="ts">
import { TreeItem, TreeItemLabel } from '@ui-sdk/vue/tree'

const props = withDefaults(defineProps<{
  value: string
  disabled?: boolean
}>(), {
  disabled: false,
})
</script>

<template>
  <TreeItem :value="props.value" :disabled="props.disabled" class="ui-menu-item">
    <TreeItemLabel class="ui-menu-item-label">
      <slot />
    </TreeItemLabel>
  </TreeItem>
</template>
