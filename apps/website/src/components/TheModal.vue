<script setup lang="ts">
defineProps<{
  title: string
  classes?: string | string[]
}>()
const open = defineModel('open', { default: false })
</script>

<template>
  <slot />

  <UiModal v-model="open" :title>
    <slot name="content" />
    <template v-if="$slots.footer" #footer>
      <slot name="footer" />
    </template>
  </UiModal>
</template>
