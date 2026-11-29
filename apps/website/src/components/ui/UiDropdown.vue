<script setup lang="ts">
import { Menu, MenuContent, MenuTrigger } from '@ui-sdk/vue/menu'
import { computed, provide, toRef } from 'vue'
import { dropdownKey } from './dropdown'

const props = withDefaults(defineProps<{
  position?: 'br' | 'bl' | 'bottom' | 'top'
  hideOnSelect?: boolean
  popupMaxHeight?: boolean
}>(), {
  position: 'bl',
  hideOnSelect: true,
  popupMaxHeight: true,
})

defineSlots<{
  trigger?: (scope: { props: Record<string, unknown> }) => unknown
  content?: () => unknown
}>()

const placement = computed(() => {
  const map = {
    bl: { side: 'bottom', align: 'start' },
    br: { side: 'bottom', align: 'end' },
    bottom: { side: 'bottom', align: 'center' },
    top: { side: 'top', align: 'center' },
  } as const
  return map[props.position]
})

provide(dropdownKey, {
  hideOnSelect: toRef(props, 'hideOnSelect'),
})
</script>

<template>
  <Menu modal="pointer">
    <MenuTrigger>
      <template #render="{ props: triggerProps }">
        <slot name="trigger" :props="triggerProps" />
      </template>
    </MenuTrigger>
    <MenuContent
      :side="placement.side"
      :align="placement.align"
      :side-offset="8"
      class="ui-dropdown"
      :class="{ 'ui-dropdown-scroll': popupMaxHeight }"
    >
      <slot name="content" />
    </MenuContent>
  </Menu>
</template>

<style scoped>
.ui-dropdown {
  box-sizing: border-box;
  min-width: 100px;
  padding: 4px 0;
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-fill-3);
  border-radius: var(--ui-radius-md);
  box-shadow: 0 4px 10px rgb(0 0 0 / 10%);
}

.ui-dropdown-scroll {
  max-height: 260px;
  overflow-y: auto;
}
</style>
