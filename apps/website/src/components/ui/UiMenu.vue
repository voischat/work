<script setup lang="ts">
import { provide } from 'vue'
import { menuKey } from './menu'

const props = withDefaults(defineProps<{
  selectedKeys?: string[]
  autoOpen?: boolean
}>(), {
  selectedKeys: () => [],
  autoOpen: false,
})

const emit = defineEmits<{
  menuItemClick: [key: string]
}>()

function select(key: string) {
  emit('menuItemClick', key)
}

provide(menuKey, {
  selectedKeys: () => props.selectedKeys,
  select,
  autoOpen: props.autoOpen,
})
</script>

<template>
  <div class="ui-menu">
    <slot />
  </div>
</template>

<style scoped>
.ui-menu {
  box-sizing: border-box;
  width: 100%;
  height: 100%;
  padding: 0 8px;
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.5715;
}
</style>
