<script setup lang="ts">
import { Tree } from '@ui-sdk/vue/tree'
import { shallowRef, watch } from 'vue'

const props = withDefaults(defineProps<{
  selectedKeys?: string[]
  expandedKeys?: string[]
}>(), {
  selectedKeys: () => [],
  expandedKeys: () => [],
})

const emit = defineEmits<{
  menuItemClick: [key: string]
}>()

const expanded = shallowRef<string[]>([...props.expandedKeys])

watch(() => props.expandedKeys, (value) => {
  expanded.value = [...value]
})

function onExpandedChange(value: string[]) {
  expanded.value = value
}

function onAction(value: string) {
  if (value.startsWith('/'))
    emit('menuItemClick', value)
}
</script>

<template>
  <Tree
    class="ui-menu"
    aria-label="Main navigation"
    :current="selectedKeys[0] ?? null"
    :expanded="expanded"
    @expanded-change="onExpandedChange"
    @action="onAction"
  >
    <slot />
  </Tree>
</template>
