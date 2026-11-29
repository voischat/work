<script setup lang="ts">
import { computed, onUnmounted, shallowRef } from 'vue'

const props = withDefaults(defineProps<{
  directions?: Array<'left' | 'right'>
  minWidth?: number
  maxWidth?: number
}>(), {
  directions: () => ['right'],
  minWidth: 0,
  maxWidth: Number.POSITIVE_INFINITY,
})

const width = defineModel<number>('width', { default: 320 })

const dragging = shallowRef(false)
let startX = 0
let startWidth = 0
let activeDirection: 'left' | 'right' = 'right'

const style = computed(() => ({ width: `${width.value}px` }))

function clamp(value: number) {
  return Math.min(Math.max(props.minWidth, value), props.maxWidth)
}

function onPointerMove(event: PointerEvent) {
  const delta = event.clientX - startX
  const next = activeDirection === 'right'
    ? startWidth + delta
    : startWidth - delta
  width.value = clamp(next)
}

function stopDrag() {
  dragging.value = false
  document.removeEventListener('pointermove', onPointerMove)
  document.removeEventListener('pointerup', stopDrag)
}

function startDrag(event: PointerEvent, direction: 'left' | 'right') {
  dragging.value = true
  activeDirection = direction
  startX = event.clientX
  startWidth = width.value
  document.addEventListener('pointermove', onPointerMove)
  document.addEventListener('pointerup', stopDrag)
  event.preventDefault()
}

onUnmounted(stopDrag)
</script>

<template>
  <div class="ui-resize-box" :class="{ 'ui-resize-box-dragging': dragging }" :style="style">
    <slot />
    <div
      v-for="direction in directions" :key="direction"
      class="ui-resize-handle" :class="[`ui-resize-handle-${direction}`]"
      @pointerdown="startDrag($event, direction)"
    />
  </div>
</template>

<style scoped>
.ui-resize-box {
  position: relative;
  flex: none;
  height: 100%;
}

.ui-resize-handle {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 5;
  width: 6px;
  cursor: col-resize;
}

.ui-resize-handle::after {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 1px;
  background: transparent;
  content: '';
  transition: background-color 0.15s ease;
}

.ui-resize-handle:hover::after,
.ui-resize-box-dragging .ui-resize-handle::after {
  background: var(--ui-color-primary);
}

.ui-resize-handle-left {
  left: -3px;
}

.ui-resize-handle-left::after {
  left: 2px;
}

.ui-resize-handle-right {
  right: -3px;
}

.ui-resize-handle-right::after {
  right: 2px;
}
</style>

<style scoped>
@media (max-width: 767.98px) {
  .ui-resize-box {
    position: absolute;
    inset: 0;
    z-index: 60;
    width: 100% !important;
    height: auto;
  }

  .ui-resize-handle {
    display: none;
  }
}
</style>
