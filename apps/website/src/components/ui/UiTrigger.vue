<script setup lang="ts">
import { computed, onUnmounted, useTemplateRef, watch } from 'vue'
import { usePopup } from './popup'

type TriggerEvent = 'hover' | 'click' | 'focus'
type TriggerPosition = 'bl' | 'br' | 'b' | 'bottom' | 'tl' | 'tr' | 't' | 'top' | 'left' | 'right'

const props = withDefaults(defineProps<{
  trigger?: TriggerEvent
  position?: TriggerPosition
  popupTranslate?: [number, number]
  unmountOnClose?: boolean
  block?: boolean
}>(), {
  trigger: 'hover',
  position: 'bl',
  popupTranslate: () => [0, 0],
  unmountOnClose: false,
  block: false,
})

const open = defineModel<boolean>('popupVisible', { default: false })
const anchorRef = useTemplateRef<HTMLElement>('anchorRef')
const panelRef = useTemplateRef<HTMLElement>('panelRef')

const placement = computed(() => {
  const map: Record<TriggerPosition, { side: 'bottom' | 'top' | 'left' | 'right', align: 'start' | 'center' | 'end' }> = {
    bl: { side: 'bottom', align: 'start' },
    br: { side: 'bottom', align: 'end' },
    b: { side: 'bottom', align: 'center' },
    bottom: { side: 'bottom', align: 'center' },
    tl: { side: 'top', align: 'start' },
    tr: { side: 'top', align: 'end' },
    t: { side: 'top', align: 'center' },
    top: { side: 'top', align: 'center' },
    left: { side: 'left', align: 'center' },
    right: { side: 'right', align: 'center' },
  }
  const base = map[props.position]
  const verticalOffset = props.position.startsWith('t')
    ? -props.popupTranslate[1]
    : props.position.startsWith('b')
      ? props.popupTranslate[1]
      : 0
  const horizontalOffset = props.position === 'left'
    ? -props.popupTranslate[0]
    : props.position === 'right'
      ? props.popupTranslate[0]
      : 0
  return { ...base, offset: verticalOffset + horizontalOffset }
})

const { style, update } = usePopup(
  () => open.value,
  () => anchorRef.value,
  () => panelRef.value,
  () => placement.value,
)

const transform = computed(() => ({
  transform: `translate(${props.popupTranslate[0]}px, ${props.popupTranslate[1]}px)`,
}))

let hoverTimer: ReturnType<typeof setTimeout> | undefined
let closeTimer: ReturnType<typeof setTimeout> | undefined

function clearTimers() {
  if (hoverTimer)
    clearTimeout(hoverTimer)
  if (closeTimer)
    clearTimeout(closeTimer)
}

function showHover() {
  clearTimers()
  hoverTimer = setTimeout(() => {
    open.value = true
  }, 80)
}

function hideHover() {
  clearTimers()
  closeTimer = setTimeout(() => {
    open.value = false
  }, 80)
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !open.value)
    return
  open.value = false
  event.preventDefault()
}

watch(open, (value) => {
  if (value)
    document.addEventListener('keydown', onKeydown, true)
  else
    document.removeEventListener('keydown', onKeydown, true)
}, { immediate: true })

onUnmounted(() => document.removeEventListener('keydown', onKeydown, true))

function onAnchorClick() {
  if (props.trigger === 'click')
    open.value = !open.value
}

function onClickOutside(event: MouseEvent) {
  const target = event.target as Node
  if (anchorRef.value?.contains(target) || panelRef.value?.contains(target))
    return
  open.value = false
}

function onDocumentPointerDown(event: MouseEvent) {
  if (open.value)
    onClickOutside(event)
}

function startClickTracking() {
  document.addEventListener('mousedown', onDocumentPointerDown, true)
}

function stopClickTracking() {
  document.removeEventListener('mousedown', onDocumentPointerDown, true)
}

function onPanelEnter() {
  if (props.trigger === 'hover')
    clearTimers()
}

function onPanelLeave() {
  if (props.trigger === 'hover')
    hideHover()
}

if (props.trigger === 'click') {
  startClickTracking()
  onUnmounted(stopClickTracking)
}

defineExpose({ update })
</script>

<template>
  <span
    ref="anchorRef"
    class="ui-trigger" :class="[block && 'ui-trigger-block']"
    @mouseenter="trigger === 'hover' && showHover()"
    @mouseleave="trigger === 'hover' && hideHover()"
    @click="onAnchorClick"
  >
    <slot />
    <Teleport to="body">
      <div
        v-if="!unmountOnClose || open"
        v-show="open"
        ref="panelRef"
        class="ui-trigger-popup"
        :style="[style, transform]"
        @mouseenter="onPanelEnter"
        @mouseleave="onPanelLeave"
      >
        <slot name="content" />
      </div>
    </Teleport>
  </span>
</template>

<style scoped>
.ui-trigger {
  display: inline-flex;
}

.ui-trigger-block {
  display: flex;
}

.ui-trigger-popup {
  z-index: 1100;
}
</style>
