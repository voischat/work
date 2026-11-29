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

<style scoped>
.ui-link {
  color: var(--ui-color-primary);
  text-decoration: none;
  cursor: pointer;
  transition: color 0.1s cubic-bezier(0, 0, 1, 1);
}

.ui-link:hover {
  color: var(--ui-color-primary-hover);
}

.ui-link-block {
  display: block;
}
</style>
