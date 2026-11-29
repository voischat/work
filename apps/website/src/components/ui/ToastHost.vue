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
          :class="['ui-toast', `ui-toast-${item.type}`]"
          @click="toast.dismiss(item.id)"
        >
          <span class="ui-toast-icon" :class="iconClass[item.type]" />
          <div class="ui-toast-body">
            <div v-if="item.title" class="ui-toast-title">{{ item.title }}</div>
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
  z-index: 3000;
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
  color: #1d2129;
  font-size: 14px;
  line-height: 21px;
  background: #fff;
  border: 1px solid #e5e6eb;
  border-radius: 2px;
  box-shadow: 0 4px 10px rgb(0 0 0 / 10%);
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
  color: #00b42a;
}

.ui-toast-error .ui-toast-icon {
  color: #f53f3f;
}

.ui-toast-warning .ui-toast-icon {
  color: #ff7d00;
}

.ui-toast-info .ui-toast-icon {
  color: #165dff;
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
</style>
