<script setup lang="ts">
import { inject, shallowRef } from 'vue'
import { menuKey } from './menu'

const menu = inject(menuKey, undefined)
const open = shallowRef(menu?.autoOpen ?? false)
</script>

<template>
  <div class="ui-sub-menu">
    <div class="ui-sub-menu-title" @click="open = !open">
      <span class="ui-sub-menu-label">
        <slot name="title" />
      </span>
      <i class="ui-sub-menu-arrow i-carbon-chevron-down" :class="[open && 'ui-sub-menu-arrow-open']" />
    </div>
    <div v-show="open" class="ui-sub-menu-content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ui-sub-menu {
  width: 100%;
}

.ui-sub-menu-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 40px;
  padding: 0 16px;
  color: var(--ui-color-text-2);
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

.ui-sub-menu-arrow-open {
  transform: rotate(180deg);
}

.ui-sub-menu-content {
  padding-left: 20px;
}
</style>
