import type { CSSProperties } from 'vue'
import { nextTick, onUnmounted, shallowRef, watch } from 'vue'

type PopupSide = 'bottom' | 'top' | 'left' | 'right'
type PopupAlign = 'start' | 'center' | 'end'

export interface PopupPlacement {
  side: PopupSide
  align: PopupAlign
  offset: number
}

export function usePopup(
  isOpen: () => boolean,
  getAnchor: () => HTMLElement | null | undefined,
  getPanel: () => HTMLElement | null | undefined,
  getPlacement: () => PopupPlacement,
) {
  const style = shallowRef<CSSProperties>({
    position: 'fixed',
    top: '0px',
    left: '0px',
    zIndex: 1100,
  })

  let frame = 0
  let bound = false

  function update() {
    const anchor = getAnchor()
    const panel = getPanel()
    if (!anchor || !panel)
      return

    const ar = anchor.getBoundingClientRect()
    const pr = panel.getBoundingClientRect()
    const { side, align, offset } = getPlacement()
    const margin = 8

    let top = 0
    let left = 0

    if (side === 'bottom' || side === 'top') {
      top = side === 'bottom'
        ? ar.bottom + offset
        : ar.top - pr.height - offset
      if (align === 'start')
        left = ar.left
      else if (align === 'end')
        left = ar.right - pr.width
      else
        left = ar.left + (ar.width - pr.width) / 2
      if (side === 'bottom' && top + pr.height > window.innerHeight - margin)
        top = ar.top - pr.height - offset
    }
    else {
      top = ar.top + (ar.height - pr.height) / 2
      left = side === 'right'
        ? ar.right + offset
        : ar.left - pr.width - offset
    }

    left = Math.min(Math.max(margin, left), window.innerWidth - pr.width - margin)
    top = Math.min(Math.max(margin, top), window.innerHeight - pr.height - margin)

    style.value = {
      position: 'fixed',
      top: `${top}px`,
      left: `${left}px`,
      zIndex: 1100,
    }
  }

  function schedule() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(update)
  }

  function bind() {
    if (bound)
      return
    bound = true
    window.addEventListener('scroll', schedule, true)
    window.addEventListener('resize', schedule)
  }

  function unbind() {
    if (!bound)
      return
    bound = false
    window.removeEventListener('scroll', schedule, true)
    window.removeEventListener('resize', schedule)
  }

  watch(isOpen, (open) => {
    if (open) {
      bind()
      nextTick(schedule)
    }
    else {
      unbind()
    }
  }, { immediate: true })

  onUnmounted(() => {
    cancelAnimationFrame(frame)
    unbind()
  })

  return { style, update: schedule }
}
