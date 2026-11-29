<script setup lang="ts">
withDefaults(defineProps<{
  direction?: 'horizontal' | 'vertical'
}>(), {
  direction: 'horizontal',
})
</script>

<template>
  <div class="ui-button-group" :class="`ui-button-group-${direction}`">
    <slot />
  </div>
</template>

<style scoped>
.ui-button-group {
  display: inline-flex;
}

.ui-button-group-vertical {
  flex-direction: column;
}

.ui-button-group > :deep(.ui-btn) {
  border-radius: 0;
}

.ui-button-group-horizontal > :deep(.ui-btn:not(:first-child)) {
  margin-left: -1px;
}

.ui-button-group-horizontal > :deep(.ui-btn:first-child) {
  border-top-left-radius: var(--ui-radius-sm);
  border-bottom-left-radius: var(--ui-radius-sm);
}

.ui-button-group-horizontal > :deep(.ui-btn:last-child) {
  border-top-right-radius: var(--ui-radius-sm);
  border-bottom-right-radius: var(--ui-radius-sm);
}

.ui-button-group-vertical > :deep(.ui-btn:not(:first-child)) {
  margin-top: -1px;
}

.ui-button-group-vertical > :deep(.ui-btn:first-child) {
  border-top-left-radius: var(--ui-radius-sm);
  border-top-right-radius: var(--ui-radius-sm);
}

.ui-button-group-vertical > :deep(.ui-btn:last-child) {
  border-bottom-right-radius: var(--ui-radius-sm);
  border-bottom-left-radius: var(--ui-radius-sm);
}
</style>
