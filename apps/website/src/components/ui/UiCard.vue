<script setup lang="ts">
import type { CSSProperties } from 'vue'

withDefaults(defineProps<{
  headerStyle?: CSSProperties
}>(), {
  headerStyle: undefined,
})
</script>

<template>
  <div class="ui-card">
    <div v-if="$slots.title || $slots.extra" class="ui-card-header" :style="headerStyle">
      <div class="ui-card-title flex-1 min-w-0" :class="{ 'max-md:basis-full': $slots.extra }">
        <slot name="title" />
      </div>
      <div v-if="$slots.extra" class="ui-card-extra">
        <slot name="extra" />
      </div>
    </div>
    <div class="ui-card-body">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ui-card {
  position: relative;
  background: var(--ui-color-bg-2);
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-sm);
}

.ui-card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  height: 46px;
  padding: 10px 16px;
}

.ui-card-title {
  color: var(--ui-color-text-1);
  font-size: 16px;
  font-weight: 500;
}

.ui-card-body {
  padding: 16px;
  color: var(--ui-color-text-2);
}

@media (max-width: 767.98px) {
  .ui-card-header {
    flex-wrap: wrap;
    gap: 8px;
    height: auto;
    min-height: 44px;
    padding: 8px 12px;
  }

  .ui-card-body {
    padding: 12px;
  }
}
</style>
