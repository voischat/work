<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  status?: string
  subtitle?: string
}>(), {
  status: '404',
  subtitle: undefined,
})

const icon = computed(() => {
  if (props.status === '403')
    return 'i-carbon-locked'
  if (props.status === '500' || props.status === 'error')
    return 'i-carbon-warning-alt'
  if (props.status === 'success')
    return 'i-carbon-checkmark-outline'
  return 'i-carbon-compass'
})
</script>

<template>
  <div class="ui-result">
    <div class="ui-result-icon">
      <i :class="icon" />
    </div>
    <div v-if="subtitle" class="ui-result-subtitle">
      {{ subtitle }}
    </div>
    <div v-if="$slots.default" class="ui-result-extra">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.ui-result {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 24px 0;
  color: var(--ui-color-text-1);
  text-align: center;
}

.ui-result-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 96px;
  height: 96px;
  color: var(--ui-color-text-3);
  font-size: 52px;
  background: var(--ui-color-fill-1);
  border-radius: var(--ui-radius-circle);
}

.ui-result-subtitle {
  margin-top: 16px;
  color: var(--ui-color-text-2);
  font-size: 14px;
  line-height: 22px;
}

.ui-result-extra {
  margin-top: 24px;
}
</style>
