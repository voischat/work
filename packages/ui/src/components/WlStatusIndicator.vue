<script setup lang="ts">
import { computed } from 'vue'
import { useWeilaUiI18n } from '../i18n'

export interface WlStatusIndicatorProps {
  status: 'idle' | 'connecting' | 'connected' | 'error'
  label?: string
}

const props = withDefaults(defineProps<WlStatusIndicatorProps>(), {
  label: '',
})

const { t } = useWeilaUiI18n()

const statusText = computed(() => {
  return props.label || t(`status.${props.status}`)
})

const statusClass = computed(() => `wl-status--${props.status}`)
</script>

<template>
  <span class="wl-status-indicator" :class="statusClass">
    <span class="wl-status-indicator__dot" />
    <span class="wl-status-indicator__text">{{ statusText }}</span>
  </span>
</template>

<style scoped>
.wl-status-indicator {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
}

.wl-status-indicator__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: var(--wl-status-idle);
}

.wl-status--connecting .wl-status-indicator__dot {
  background-color: var(--wl-warning);
  animation: pulse 1.5s infinite;
}

.wl-status--connected .wl-status-indicator__dot {
  background-color: var(--wl-success);
}

.wl-status--error .wl-status-indicator__dot {
  background-color: var(--wl-danger);
}

@keyframes pulse {
  0%,
  100% {
    opacity: 1;
  }
  50% {
    opacity: 0.4;
  }
}
</style>
