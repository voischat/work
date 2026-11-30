<script setup lang="ts">
import { Tooltip, TooltipContent, TooltipTrigger } from '@ui-sdk/vue/tooltip'

withDefaults(defineProps<{
  content?: string
  position?: 'top' | 'bottom' | 'left' | 'right'
}>(), {
  content: '',
  position: 'top',
})
defineSlots<{
  trigger?: (scope: { props: Record<string, unknown> }) => unknown
  content?: () => unknown
  default?: () => unknown
}>()
</script>

<template>
  <Tooltip :delay="80" :close-delay="80">
    <TooltipTrigger>
      <template #render="{ props }">
        <slot name="trigger" :props="props" />
      </template>
    </TooltipTrigger>
    <TooltipContent :side="position" :side-offset="4">
      <div class="ui-tooltip">
        <slot name="content">
          {{ content }}
        </slot>
      </div>
    </TooltipContent>
  </Tooltip>
</template>
