<script setup lang="ts">
import type { TabPaneRecord } from './tabs'
import { Tabs, TabsList, TabsTab } from '@ui-sdk/vue/tabs'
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

function onValueChange(value: string | null) {
  if (value !== null)
    select(value)
}

provide(tabsKey, {
  register,
  unregister,
})
</script>

<template>
  <Tabs :value="activeKey || null" class="ui-tabs" @value-change="onValueChange">
    <TabsList class="ui-tabs-header" aria-label="Tabs">
      <TabsTab v-for="pane in panes" :key="pane.key" :value="pane.key" class="ui-tabs-tab">
        {{ pane.title }}
      </TabsTab>
    </TabsList>
    <div class="ui-tabs-body">
      <slot />
    </div>
  </Tabs>
</template>
