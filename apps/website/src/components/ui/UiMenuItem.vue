<script setup lang="ts">
import { computed, getCurrentInstance, inject } from 'vue'
import { menuKey } from './menu'

const props = withDefaults(defineProps<{
  disabled?: boolean
}>(), {
  disabled: false,
})

const menu = inject(menuKey, undefined)
const instance = getCurrentInstance()
const itemKey = String(instance?.vnode.key ?? '')

const selected = computed(() => menu?.selectedKeys().includes(itemKey) ?? false)

function onClick() {
  if (props.disabled || !menu)
    return
  menu.select(itemKey)
}
</script>

<template>
  <div
    class="ui-menu-item" :class="[selected && 'ui-menu-item-selected', disabled && 'ui-menu-item-disabled']"
    @click="onClick"
  >
    <slot />
  </div>
</template>

<style scoped>
.ui-menu-item {
  display: flex;
  align-items: center;
  height: 40px;
  padding: 0 16px;
  overflow: hidden;
  color: var(--ui-color-text-2);
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
  transition: background-color 0.2s cubic-bezier(0, 0, 1, 1), color 0.2s cubic-bezier(0, 0, 1, 1);
}

.ui-menu-item:hover {
  background: var(--ui-color-fill-2);
}

.ui-menu-item-selected {
  color: var(--ui-color-primary);
  font-weight: 500;
  background: var(--ui-color-fill-2);
}

.ui-menu-item-disabled {
  color: var(--ui-color-text-4);
  background: transparent;
  cursor: not-allowed;
}
</style>
