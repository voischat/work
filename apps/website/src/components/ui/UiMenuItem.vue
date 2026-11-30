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

<style>
.ui-menu-item-label {
  display: flex;
  align-items: center;
  box-sizing: border-box;
  width: 100%;
  height: 40px;
  padding: 0 16px;
  overflow: hidden;
  color: var(--ui-color-text-2);
  font-size: 14px;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
  transition: background-color 0.2s cubic-bezier(0, 0, 1, 1), color 0.2s cubic-bezier(0, 0, 1, 1);
}

.ui-menu-item-label:hover {
  background: var(--ui-color-fill-2);
}

.ui-menu-item-label[data-current] {
  color: var(--ui-color-primary);
  font-weight: 500;
  background: var(--ui-color-fill-2);
}

.ui-menu-item-label[data-disabled] {
  color: var(--ui-color-text-4);
  background: transparent;
  cursor: not-allowed;
}

.ui-menu-item:focus-visible .ui-menu-item-label {
  outline: 2px solid var(--ui-color-primary);
  outline-offset: -2px;
}
</style>
