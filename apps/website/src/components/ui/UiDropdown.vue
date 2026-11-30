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
