<script setup lang="ts">
import { computed, inject, onUnmounted } from 'vue'
import { stepsKey } from './steps'

withDefaults(defineProps<{
  title?: string
  description?: string
}>(), {
  title: '',
  description: '',
})

const steps = inject(stepsKey, undefined)
const id = steps?.register()
const index = computed(() => steps
  ? steps.items.value.indexOf(id ?? -1)
  : 0)
const status = computed(() => {
  if (!steps)
    return 'wait'
  const position = index.value + 1
  if (position < steps.current.value)
    return 'finish'
  if (position === steps.current.value)
    return 'process'
  return 'wait'
})
const isLast = computed(() => steps
  ? index.value === steps.items.value.length - 1
  : true)

onUnmounted(() => {
  if (steps && id !== undefined)
    steps.unregister(id)
})
</script>

<template>
  <div class="ui-step" :class="[`ui-step-${status}`, isLast && 'ui-step-last']">
    <span class="ui-step-icon">
      <i v-if="status === 'finish'" class="i-carbon-checkmark" />
      <span v-else>{{ index + 1 }}</span>
    </span>
    <div class="ui-step-content">
      <div class="ui-step-title">
        {{ title }}
      </div>
      <div v-if="description" class="ui-step-description">
        {{ description }}
      </div>
    </div>
  </div>
</template>

<style scoped>
.ui-step {
  position: relative;
  display: flex;
  flex: 1;
  gap: 4px;
  align-items: flex-start;
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
}

.ui-step-last {
  flex: 0 0 auto;
  padding-right: 8px;
}

.ui-step:not(.ui-step-last)::after {
  position: absolute;
  top: 14px;
  right: 12px;
  left: 32px;
  height: 1px;
  background: var(--ui-color-border-2);
  content: '';
}

.ui-step-finish:not(.ui-step-last)::after {
  background: var(--ui-color-primary);
}

.ui-step-icon {
  position: relative;
  z-index: 1;
  display: flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  color: var(--ui-color-text-3);
  font-size: 16px;
  line-height: 26px;
  background: var(--ui-color-bg-1);
  border: 1px solid transparent;
  border-radius: var(--ui-radius-circle);
}

.ui-step-process .ui-step-icon {
  color: #fff;
  background: var(--ui-color-primary);
}

.ui-step-finish .ui-step-icon {
  color: var(--ui-color-primary);
  background: var(--ui-color-link-light-1);
}

.ui-step-content {
  position: relative;
  z-index: 1;
  display: inline-block;
  min-width: 0;
  background: var(--ui-color-bg-1);
}

.ui-step-title {
  padding-right: 12px;
  color: var(--ui-color-text-2);
  font-size: 16px;
  line-height: 28px;
}

.ui-step-process .ui-step-title,
.ui-step-finish .ui-step-title {
  color: var(--ui-color-text-1);
}

.ui-step-description {
  max-width: 140px;
  margin-top: 2px;
  color: var(--ui-color-text-3);
  font-size: 12px;
  line-height: 21px;
  white-space: normal;
}

@media (max-width: 767.98px) {
  .ui-step {
    flex: none;
    width: 100%;
    white-space: normal;
  }

  .ui-step:not(.ui-step-last)::after {
    display: none;
  }

  .ui-step-last {
    padding-right: 0;
  }

  .ui-step-title {
    font-size: 15px;
    line-height: 24px;
  }

  .ui-step-description {
    max-width: none;
  }
}
</style>
