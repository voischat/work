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
