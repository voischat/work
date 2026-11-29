<script setup lang="ts">
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@ui-sdk/vue/collapsible'
import { inject } from 'vue'
import { menuKey } from './menu'

const menu = inject(menuKey, undefined)
</script>

<template>
  <Collapsible class="ui-sub-menu" :default-open="menu?.autoOpen ?? false">
    <CollapsibleTrigger class="ui-sub-menu-title">
      <span class="ui-sub-menu-label">
        <slot name="title" />
      </span>
      <i class="ui-sub-menu-arrow i-carbon-chevron-down" />
    </CollapsibleTrigger>
    <CollapsiblePanel class="ui-sub-menu-content">
      <slot />
    </CollapsiblePanel>
  </Collapsible>
</template>

<style scoped>
.ui-sub-menu {
  width: 100%;
}

.ui-sub-menu-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  width: 100%;
  height: 40px;
  padding: 0 16px;
  color: var(--ui-color-text-2);
  font-family: inherit;
  font-size: 14px;
  text-align: left;
  background: none;
  border: 0;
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
  flex: none;
  margin-left: 8px;
  color: var(--ui-color-text-3);
  font-size: 12px;
  transition: transform 0.2s ease;
}

.ui-sub-menu-title[data-open] .ui-sub-menu-arrow,
.ui-sub-menu-title[data-state='open'] .ui-sub-menu-arrow {
  transform: rotate(180deg);
}

.ui-sub-menu-content {
  padding-left: 20px;
}
</style>
