<script setup lang="ts">
import type { TabPaneRecord } from './tabs'
import { TabsPanel } from '@ui-sdk/vue/tabs'
import { getCurrentInstance, inject, onUnmounted, watch } from 'vue'
import { tabsKey } from './tabs'

const props = withDefaults(defineProps<{
  title?: string
}>(), {
  title: '',
})

const tabs = inject(tabsKey, undefined)
const instance = getCurrentInstance()
const record: TabPaneRecord = {
  key: String(instance?.vnode.key ?? ''),
  title: props.title,
}

tabs?.register(record)
watch(() => props.title, (title) => {
  record.title = title
})

onUnmounted(() => tabs?.unregister(record))
</script>

<template>
  <TabsPanel :value="record.key" keep-mounted class="ui-tab-pane">
    <slot />
  </TabsPanel>
</template>
