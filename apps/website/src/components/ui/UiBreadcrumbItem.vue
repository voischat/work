<script setup lang="ts">
</script>

<template>
  <span class="ui-breadcrumb-item">
    <slot />
  </span>
</template>

<style scoped>
.ui-breadcrumb-item {
  display: inline-flex;
  align-items: center;
  color: var(--ui-color-text-3);
}

.ui-breadcrumb-item + .ui-breadcrumb-item::before {
  margin: 0 4px;
  color: var(--ui-color-text-3);
  content: '/';
}

.ui-breadcrumb-item:last-child {
  color: var(--ui-color-text-2);
}
</style>
