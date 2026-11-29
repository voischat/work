<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  color?: string
  size?: 'small' | 'medium' | 'large'
  shape?: 'square' | 'round'
}>(), {
  color: 'gray',
  size: 'medium',
  shape: 'square',
})

const tone = computed(() => props.color || 'gray')
</script>

<template>
  <span class="ui-tag" :class="[`ui-tag-${tone}`, `ui-tag-${size}`, `ui-tag-${shape}`]">
    <slot />
  </span>
</template>

<style scoped>
.ui-tag {
  display: inline-flex;
  align-items: center;
  box-sizing: border-box;
  width: fit-content;
  height: 24px;
  padding: 0 8px;
  font-size: 12px;
  font-weight: 500;
  line-height: 22px;
  white-space: nowrap;
  border: 1px solid transparent;
  border-radius: var(--ui-radius-sm);
}

.ui-tag-small {
  height: 20px;
  line-height: 18px;
}

.ui-tag-large {
  height: 32px;
  font-size: 14px;
  line-height: 30px;
}

.ui-tag-round {
  border-radius: 9999px;
}

.ui-tag-gray {
  color: var(--ui-color-text-2);
  background: var(--ui-color-fill-2);
}

.ui-tag-green {
  color: var(--ui-color-success);
  background: var(--ui-color-success-light-1);
}

.ui-tag-blue {
  color: #3491fa;
  background: #e8f7ff;
}

.ui-tag-arcoblue {
  color: var(--ui-color-primary);
  background: var(--ui-color-link-light-1);
}

.ui-tag-red {
  color: var(--ui-color-danger);
  background: var(--ui-color-danger-light-1);
}

.ui-tag-orange {
  color: var(--ui-color-warning);
  background: var(--ui-color-warning-light-1);
}

.ui-tag-orangered {
  color: #f77234;
  background: #fff3e8;
}

.ui-tag-magenta {
  color: #f5319d;
  background: #ffe8f1;
}

.ui-tag-purple {
  color: #722ed1;
  background: #f5e8ff;
}
</style>
