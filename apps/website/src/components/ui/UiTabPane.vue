<script setup lang="ts">
import { computed, getCurrentInstance, inject, onUnmounted, watch } from 'vue'
import type { TabPaneRecord } from './tabs'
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

const active = computed(() => tabs?.activeKey.value === record.key)

onUnmounted(() => tabs?.unregister(record))
</script>

<template>
  <div v-show="active" class="ui-tab-pane">
    <slot />
  </div>
</template>
