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

<style>
.ui-sub-menu-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  width: 100%;
  height: 40px;
  padding: 0 16px;
  color: var(--ui-color-text-2);
  font-size: 14px;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-sub-menu-title:hover {
  background: var(--ui-color-fill-2);
}

.ui-sub-menu-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-sub-menu-arrow {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 12px;
  height: 12px;
  margin-left: 8px;
  color: var(--ui-color-text-3);
  font-size: 12px;
  transition: transform 0.2s ease;
}

.ui-sub-menu-arrow[data-expanded] {
  transform: rotate(180deg);
}

.ui-sub-menu-content {
  padding-left: 20px;
}
</style>
