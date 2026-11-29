<script setup lang="ts">
withDefaults(defineProps<{
  bordered?: boolean
  size?: 'small' | 'medium' | 'large'
}>(), {
  bordered: false,
  size: 'medium',
})
</script>

<template>
  <div class="ui-list" :class="[`ui-list-${size}`, bordered && 'ui-list-bordered']">
    <slot />
  </div>
</template>

<style scoped>
.ui-list {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  width: 100%;
  overflow-y: auto;
}

.ui-list-bordered {
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-sm);
}

.ui-list > :slotted(*) {
  padding: 12px 16px;
  border-top: 1px solid var(--ui-color-fill-2);
}

.ui-list-small > :slotted(*) {
  padding: 8px 12px;
}

.ui-list > :slotted(*:first-child) {
  border-top: 0;
}
</style>
