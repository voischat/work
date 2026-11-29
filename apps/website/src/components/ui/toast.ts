import type { VNode } from 'vue'
import { createToaster } from '@ui-sdk/vue/toast'
import { h } from 'vue'

export type ToastType = 'success' | 'error' | 'warning' | 'info'
type ToastContent = string | (() => VNode)

export interface ToastOptions {
  content: ToastContent
  title?: string
  duration?: number
}

const DEFAULT_DURATION = 3000

export const toaster = createToaster<string | VNode>({ duration: DEFAULT_DURATION })

function normalize(input: string | ToastOptions): ToastOptions {
  return typeof input === 'string'
    ? { content: input }
    : input
}

function contentNode(content: ToastContent): string | VNode {
  return typeof content === 'string'
    ? content
    : h(content)
}

function push(type: ToastType, input: string | ToastOptions) {
  const options = normalize(input)
  const content = contentNode(options.content)
  return toaster[type]({
    title: options.title ?? content,
    description: options.title ? content : undefined,
    duration: options.duration ?? DEFAULT_DURATION,
  })
}

function dismiss(id: string) {
  toaster.dismiss(id)
}

export const toast = {
  success: (input: string | ToastOptions) => push('success', input),
  error: (input: string | ToastOptions) => push('error', input),
  warning: (input: string | ToastOptions) => push('warning', input),
  info: (input: string | ToastOptions) => push('info', input),
  dismiss,
  clear() {
    toaster.dismiss()
  },
}
