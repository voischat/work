import type { VNodeChild } from 'vue'
import { shallowRef } from 'vue'

export type ToastType = 'success' | 'error' | 'warning' | 'info'
type ToastContent = string | (() => VNodeChild)

export interface ToastOptions {
  content: ToastContent
  title?: string
  duration?: number
}

export interface ToastItem {
  id: number
  type: ToastType
  content: ToastContent
  title?: string
  duration: number
}

const DEFAULT_DURATION = 3000

export const toastItems = shallowRef<ToastItem[]>([])

const timers = new Map<number, ReturnType<typeof setTimeout>>()
let nextId = 0

function normalize(input: string | ToastOptions): ToastOptions {
  return typeof input === 'string'
    ? { content: input }
    : input
}
function dismissToast(id: number) {
  const timer = timers.get(id)
  if (timer) {
    clearTimeout(timer)
    timers.delete(id)
  }
  toastItems.value = toastItems.value.filter(item => item.id !== id)
}

function push(type: ToastType, input: string | ToastOptions) {
  const options = normalize(input)
  const duration = options.duration ?? DEFAULT_DURATION
  const id = nextId++

  toastItems.value = [
    ...toastItems.value,
    {
      id,
      type,
      content: options.content,
      title: options.title,
      duration,
    },
  ]

  if (duration > 0)
    timers.set(id, setTimeout(dismissToast, duration, id))

  return id
}

export const toast = {
  success: (input: string | ToastOptions) => push('success', input),
  error: (input: string | ToastOptions) => push('error', input),
  warning: (input: string | ToastOptions) => push('warning', input),
  info: (input: string | ToastOptions) => push('info', input),
  dismiss: dismissToast,
  clear() {
    for (const timer of timers.values())
      clearTimeout(timer)
    timers.clear()
    toastItems.value = []
  },
}
