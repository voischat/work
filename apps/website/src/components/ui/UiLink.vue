<script setup lang="ts">
withDefaults(defineProps<{
  href?: string
  target?: string
  rel?: string
  block?: boolean
}>(), {
  block: false,
})
</script>

<template>
  <a
    class="ui-link" :class="[block && 'ui-link-block']"
    :href="href || undefined"
    :target="target"
    :rel="rel"
  >
    <slot />
  </a>
</template>
