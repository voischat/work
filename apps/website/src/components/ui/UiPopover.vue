<script setup lang="ts">
import { Popover, PopoverContent as PopoverPanel, PopoverTrigger } from '@ui-sdk/vue/popover'

type Side = 'top' | 'right' | 'bottom' | 'left'
type Align = 'start' | 'center' | 'end'

withDefaults(defineProps<{
  side?: Side
  align?: Align
  sideOffset?: number
  alignOffset?: number
  hover?: boolean
  delay?: number
  closeDelay?: number
  contentClass?: string
}>(), {
  side: 'bottom',
  align: 'start',
  sideOffset: 8,
  alignOffset: 0,
  hover: false,
  delay: 80,
  closeDelay: 80,
  contentClass: '',
})

defineSlots<{
  trigger?: (scope: { props: Record<string, unknown> }) => unknown
  content?: () => unknown
  default?: () => unknown
}>()
const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <Popover v-model:open="open" :open-on-hover="hover" :delay="delay" :close-delay="closeDelay">
    <PopoverTrigger>
      <template #render="{ props }">
        <slot name="trigger" :props="props" />
      </template>
    </PopoverTrigger>
    <PopoverPanel
      :side="side"
      :align="align"
      :side-offset="sideOffset"
      :align-offset="alignOffset"
      :class="contentClass"
    >
      <slot />
    </PopoverPanel>
  </Popover>
</template>
