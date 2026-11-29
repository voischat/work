<script setup lang="ts">
import type { UiModalProps } from './modal'
import { computed, onUnmounted, watch } from 'vue'

const props = withDefaults(defineProps<UiModalProps>(), {
  modelValue: false,
  title: '',
  footer: true,
  width: 520,
  maskClosable: true,
  escToClose: true,
  closable: true,
  bodyStyle: undefined,
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
  'cancel': []
}>()

const widthStyle = computed(() => {
  if (typeof props.width === 'number')
    return `${props.width}px`
  return /^\d+$/.test(props.width)
    ? `${props.width}px`
    : props.width
})

let lockCount = 0
let previousOverflow = ''

function lockScroll() {
  if (lockCount++ === 0) {
    previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
  }
}

function unlockScroll() {
  if (lockCount > 0 && --lockCount === 0)
    document.body.style.overflow = previousOverflow
}

function close() {
  emit('update:modelValue', false)
  emit('cancel')
}

function onKeydown(event: KeyboardEvent) {
  if (event.defaultPrevented)
    return
  if (event.key === 'Escape' && props.escToClose)
    close()
}

watch(() => props.modelValue, (open) => {
  if (open) {
    lockScroll()
    document.addEventListener('keydown', onKeydown)
  }
  else {
    unlockScroll()
    document.removeEventListener('keydown', onKeydown)
  }
}, { immediate: true })

onUnmounted(() => {
  if (props.modelValue) {
    unlockScroll()
    document.removeEventListener('keydown', onKeydown)
  }
})
</script>

<template>
  <Teleport to="body">
    <Transition name="ui-modal-fade">
      <div v-if="modelValue" class="ui-modal-root">
        <div class="ui-modal-mask" @click="maskClosable && close()" />
        <div class="ui-modal-wrapper" @click.self="maskClosable && close()">
          <div class="ui-modal" :style="{ width: widthStyle }">
            <div v-if="title || closable" class="ui-modal-header">
              <div class="ui-modal-title">
                {{ title }}
              </div>
              <button v-if="closable" type="button" class="ui-modal-close" @click="close">
                <i class="i-carbon-close" />
              </button>
            </div>
            <div class="ui-modal-body" :style="bodyStyle">
              <slot />
            </div>
            <div v-if="footer !== false && $slots.footer" class="ui-modal-footer">
              <slot name="footer" />
            </div>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.ui-modal-root {
  position: fixed;
  inset: 0;
  z-index: 1001;
}

.ui-modal-mask {
  position: absolute;
  inset: 0;
  background: rgb(29 33 41 / 60%);
}

.ui-modal-wrapper {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 40px 16px;
  overflow: auto;
}

.ui-modal {
  position: relative;
  display: block;
  flex: none;
  max-width: calc(100vw - 32px);
  margin: auto;
  overflow: hidden;
  color: var(--ui-color-text-1);
  line-height: 1.5715;
  text-align: left;
  white-space: initial;
  background: var(--ui-color-bg-3);
  border-radius: var(--ui-radius-md);
}

.ui-modal-header {
  position: relative;
  display: flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  height: 48px;
  padding: 0 20px;
  border-bottom: 1px solid var(--ui-color-border-2);
}

.ui-modal-title {
  overflow: hidden;
  font-size: 16px;
  font-weight: 500;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.ui-modal-close {
  position: absolute;
  right: 16px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  color: var(--ui-color-text-1);
  font-size: 12px;
  background: none;
  border: 0;
  border-radius: var(--ui-radius-sm);
  cursor: pointer;
}

.ui-modal-close:hover {
  background: var(--ui-color-fill-2);
}

.ui-modal-body {
  padding: 24px 20px;
  overflow: auto;
  color: var(--ui-color-text-1);
  font-size: 14px;
}

.ui-modal-footer {
  box-sizing: border-box;
  padding: 16px 20px;
  text-align: right;
  border-top: 1px solid var(--ui-color-border-2);
}

.ui-modal-fade-enter-active,
.ui-modal-fade-leave-active {
  transition: opacity 0.2s ease;
}

.ui-modal-fade-enter-active .ui-modal,
.ui-modal-fade-leave-active .ui-modal {
  transition: transform 0.2s ease;
}

.ui-modal-fade-enter-from,
.ui-modal-fade-leave-to {
  opacity: 0;
}

.ui-modal-fade-enter-from .ui-modal,
.ui-modal-fade-leave-to .ui-modal {
  transform: translateY(-12px);
}

@media (max-width: 767.98px) {
  .ui-modal-wrapper {
    padding: 0;
  }

  .ui-modal {
    display: flex;
    flex-direction: column;
    width: 100% !important;
    max-width: none;
    height: 100dvh;
    margin: 0;
    border-radius: 0;
  }

  .ui-modal-header {
    height: 52px;
  }

  .ui-modal-body {
    flex: 1;
    padding: 16px;
  }

  .ui-modal-footer {
    padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
  }

  .ui-modal-close {
    width: 36px;
    height: 36px;
    font-size: 16px;
  }
}
</style>
