<script setup lang="ts">
import UiTrigger from './UiTrigger.vue'

withDefaults(defineProps<{
  content?: string
  position?: 'top' | 'bottom' | 'left' | 'right'
}>(), {
  position: 'top',
})
</script>

<template>
  <UiTrigger trigger="hover" :position="position" :popup-translate="[0, -4]">
    <slot />
    <template #content>
      <div class="ui-tooltip">
        <slot name="content">
          {{ content }}
        </slot>
      </div>
    </template>
  </UiTrigger>
</template>

<style scoped>
.ui-tooltip {
  max-width: 350px;
  padding: 8px 12px;
  color: #fff;
  font-size: 14px;
  line-height: 1.5715;
  text-align: left;
  background: var(--ui-color-text-1);
  border-radius: var(--ui-radius-md);
}
</style>
