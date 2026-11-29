<script setup lang="ts">
import type { ToastType } from './toast'
import { toast, toastItems } from './toast'

const iconClass: Record<ToastType, string> = {
  success: 'i-carbon-checkmark-filled',
  error: 'i-carbon-close-filled',
  warning: 'i-carbon-warning-filled',
  info: 'i-carbon-information-filled',
}
</script>

<template>
  <Teleport to="body">
    <div class="ui-toast-list" role="status" aria-live="polite">
      <TransitionGroup name="ui-toast">
        <div
          v-for="item in toastItems" :key="item.id"
          class="ui-toast" :class="[`ui-toast-${item.type}`]"
          @click="toast.dismiss(item.id)"
        >
          <span class="ui-toast-icon" :class="iconClass[item.type]" />
          <div class="ui-toast-body">
            <div v-if="item.title" class="ui-toast-title">
              {{ item.title }}
            </div>
            <div class="ui-toast-content">
              <template v-if="typeof item.content === 'string'">
                {{ item.content }}
              </template>
              <component :is="item.content" v-else />
            </div>
          </div>
        </div>
      </TransitionGroup>
    </div>
  </Teleport>
</template>

<style scoped>
.ui-toast-list {
  position: fixed;
  top: 40px;
  left: 50%;
  z-index: var(--ui-z-toast);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  transform: translateX(-50%);
  pointer-events: none;
}

.ui-toast {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 43px;
  max-width: 60vw;
  padding: 10px 16px;
  color: var(--ui-color-text-1);
  font-size: var(--ui-font-size);
  line-height: var(--ui-line-height);
  background: var(--ui-color-bg-1);
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-sm);
  box-shadow: var(--ui-shadow-popup);
  cursor: pointer;
  pointer-events: auto;
}

.ui-toast-icon {
  flex: none;
  width: 20px;
  height: 20px;
}

.ui-toast-body {
  display: flex;
  flex-direction: column;
}

.ui-toast-title {
  font-weight: 600;
}

.ui-toast-success .ui-toast-icon {
  color: var(--ui-color-success);
}

.ui-toast-error .ui-toast-icon {
  color: var(--ui-color-danger);
}

.ui-toast-warning .ui-toast-icon {
  color: var(--ui-color-warning);
}

.ui-toast-info .ui-toast-icon {
  color: var(--ui-color-primary);
}

.ui-toast-enter-active,
.ui-toast-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}

.ui-toast-enter-from,
.ui-toast-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

.ui-toast-move {
  transition: transform 0.2s ease;
}

@media (max-width: 767.98px) {
  .ui-toast-list {
    top: calc(16px + env(safe-area-inset-top));
    width: calc(100% - 24px);
  }

  .ui-toast {
    width: 100%;
    max-width: none;
    min-height: 44px;
  }
}
</style>
