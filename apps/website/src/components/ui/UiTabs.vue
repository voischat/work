<script setup lang="ts">
import type { TabPaneRecord } from './tabs'
import { computed, provide, shallowRef } from 'vue'
import { tabsKey } from './tabs'

const props = withDefaults(defineProps<{
  activeKey?: string
}>(), {
  activeKey: undefined,
})

const emit = defineEmits<{
  'update:activeKey': [key: string]
  'change': [key: string]
}>()

const panes = shallowRef<TabPaneRecord[]>([])
const internal = shallowRef('')

function register(record: TabPaneRecord) {
  panes.value = [...panes.value, record]
  if (!internal.value)
    internal.value = record.key
}

function unregister(record: TabPaneRecord) {
  panes.value = panes.value.filter(item => item !== record)
  if (internal.value === record.key)
    internal.value = panes.value[0]?.key ?? ''
}

const activeKey = computed(() => props.activeKey ?? internal.value)

function select(key: string) {
  internal.value = key
  emit('update:activeKey', key)
  emit('change', key)
}

provide(tabsKey, {
  activeKey,
  register,
  unregister,
  select,
})
</script>

<template>
  <div class="ui-tabs">
    <div class="ui-tabs-header">
      <button
        v-for="pane in panes" :key="pane.key"
        type="button"
        class="ui-tabs-tab" :class="[pane.key === activeKey && 'ui-tabs-tab-active']"
        @click="select(pane.key)"
      >
        {{ pane.title }}
      </button>
    </div>
    <div class="ui-tabs-body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ui-tabs {
  width: 100%;
}

.ui-tabs-header {
  display: flex;
  border-bottom: 1px solid var(--ui-color-border-2);
}

.ui-tabs-tab {
  position: relative;
  padding: 8px 0;
  margin-right: 24px;
  color: var(--ui-color-text-2);
  font-family: inherit;
  font-size: 14px;
  line-height: 22px;
  white-space: nowrap;
  background: none;
  border: 0;
  cursor: pointer;
}

.ui-tabs-tab:hover {
  color: var(--ui-color-text-1);
}

.ui-tabs-tab-active {
  color: var(--ui-color-primary);
  font-weight: 500;
}

.ui-tabs-tab-active::after {
  position: absolute;
  right: 0;
  bottom: -1px;
  left: 0;
  height: 2px;
  background: var(--ui-color-primary);
  content: '';
}

.ui-tabs-body {
  padding-top: 16px;
}

@media (max-width: 767.98px) {
  .ui-tabs-header {
    overflow-x: auto;
    scrollbar-width: none;
  }

  .ui-tabs-header::-webkit-scrollbar {
    display: none;
  }

  .ui-tabs-tab {
    padding: 10px 0;
    margin-right: 20px;
  }
}
</style>
