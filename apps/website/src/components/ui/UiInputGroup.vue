<script setup lang="ts">
</script>

<template>
  <div class="ui-input-group">
    <slot />
  </div>
</template>

<style scoped>
.ui-input-group {
  display: flex;
  width: 100%;
}

.ui-input-group > :deep(.ui-input),
.ui-input-group > :deep(.ui-select) {
  border-radius: 0;
}

.ui-input-group > :deep(.ui-input:first-child),
.ui-input-group > :deep(.ui-select:first-child) {
  border-top-left-radius: var(--ui-radius-sm);
  border-bottom-left-radius: var(--ui-radius-sm);
}

.ui-input-group > :deep(.ui-input:last-child) {
  border-top-right-radius: var(--ui-radius-sm);
  border-bottom-right-radius: var(--ui-radius-sm);
}
</style>
