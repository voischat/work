<script setup lang="ts">
import { TreeGroup, TreeItem, TreeItemIndicator, TreeItemLabel } from '@ui-sdk/vue/tree'

const props = withDefaults(defineProps<{
  value: string
}>(), {})
</script>

<template>
  <TreeItem :value="props.value" branch class="ui-sub-menu">
    <TreeItemLabel class="ui-sub-menu-title">
      <span class="ui-sub-menu-label">
        <slot name="title" />
      </span>
      <TreeItemIndicator class="ui-sub-menu-arrow">
        <i class="i-carbon-chevron-down" />
      </TreeItemIndicator>
    </TreeItemLabel>
    <TreeGroup keep-mounted class="ui-sub-menu-content">
      <slot />
    </TreeGroup>
  </TreeItem>
</template>
