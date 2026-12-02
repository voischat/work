<script setup lang="ts">
import type { UiButtonProps } from '~/components/ui/button'
import type { UiModalProps } from '~/components/ui/modal'

withDefaults(defineProps<{
  title: string
  trigger?: UiButtonProps
  modal?: Omit<UiModalProps, 'modelValue' | 'title'>
}>(), {
  trigger: () => ({}),
  modal: () => ({}),
})

const slots = defineSlots<{
  default: (props: object) => any
  content: (props: object) => any
  footer: (props: object) => any
}>()

const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <div inline-block @click="open = true">
    <slot>
      <UiButton w-full v-bind="trigger">
        {{ title }}
      </UiButton>
    </slot>
  </div>
  <UiModal v-if="open" v-bind="modal" v-model="open" :footer="!!slots.footer" :title>
    <slot name="content" />

    <template #footer>
      <slot name="footer" />
    </template>
  </UiModal>
</template>
