<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, shallowRef } from 'vue'

const props = withDefaults(defineProps<{
  targetContainer?: string
  visibleHeight?: number
  absolute?: boolean
}>(), {
  targetContainer: undefined,
  visibleHeight: 400,
  absolute: false,
})

const visible = shallowRef(false)
let handleScroll: (() => void) | undefined
let scroller: HTMLElement | Window | undefined

function findScroller(el: HTMLElement | null): HTMLElement | Window {
  let current = el?.parentElement
  while (current) {
    const overflow = getComputedStyle(current).overflowY
    if (overflow === 'auto' || overflow === 'scroll')
      return current
    current = current.parentElement
  }
  return window
}

function scrollTopOf(target: HTMLElement | Window) {
  return target instanceof Window
    ? window.scrollY
    : target.scrollTop
}

function bind() {
  const target = props.targetContainer
    ? document.querySelector<HTMLElement>(props.targetContainer)
    : document.documentElement
  scroller = findScroller(target)
  handleScroll = () => {
    visible.value = scrollTopOf(scroller!) > props.visibleHeight
  }
  scroller.addEventListener('scroll', handleScroll, { passive: true })
  handleScroll()
}

function toTop() {
  scroller?.scrollTo({ top: 0, behavior: 'smooth' })
}

onMounted(() => nextTick(bind))
onUnmounted(() => {
  if (handleScroll)
    scroller?.removeEventListener('scroll', handleScroll)
})
</script>

<template>
  <button v-if="visible" class="ui-back-top" :class="[absolute && 'ui-back-top-absolute']" @click="toTop">
    <i class="i-carbon-arrow-up" />
  </button>
</template>

<style scoped>
.ui-back-top {
  position: fixed;
  right: 40px;
  bottom: 40px;
  z-index: 900;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  color: var(--ui-color-text-2);
  font-size: 18px;
  background: var(--ui-color-bg-2);
  border: 1px solid var(--ui-color-border-2);
  border-radius: var(--ui-radius-circle);
  box-shadow: var(--ui-shadow-popup);
  cursor: pointer;
}

.ui-back-top:hover {
  color: var(--ui-color-primary);
}

.ui-back-top-absolute {
  position: absolute;
  right: 16px;
  bottom: 16px;
}
</style>
