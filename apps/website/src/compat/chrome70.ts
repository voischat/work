const globalObject = typeof window !== 'undefined'
  ? window
  : globalThis

function defineMissing(target: object, key: string, value: unknown): void {
  if (key in target)
    return
  Object.defineProperty(target, key, {
    value,
    configurable: true,
    writable: true,
  })
}

export function fromEntriesImpl(iterable: Iterable<readonly [PropertyKey, unknown]>): Record<PropertyKey, unknown> {
  if (iterable == null)
    throw new TypeError('Object.fromEntries requires an iterable')
  const result: Record<PropertyKey, unknown> = {}
  for (const entry of iterable) {
    if (entry == null)
      throw new TypeError('Object.fromEntries: iterator value is not an object')
    Object.defineProperty(result, entry[0], {
      value: entry[1],
      enumerable: true,
      configurable: true,
      writable: true,
    })
  }
  return result
}

export function hasOwnImpl(target: object, key: PropertyKey): boolean {
  if (target == null)
    throw new TypeError('Object.hasOwn called on null or undefined')
  // eslint-disable-next-line e18e/prefer-object-has-own
  return Object.prototype.hasOwnProperty.call(target, key)
}

export function allSettledImpl<T>(iterable: Iterable<T | PromiseLike<T>>): Promise<Array<
  { status: 'fulfilled', value: T } | { status: 'rejected', reason: unknown }
>> {
  return Promise.all(Array.from(iterable, item => Promise.resolve(item).then(
    value => ({ status: 'fulfilled' as const, value }),
    reason => ({ status: 'rejected' as const, reason }),
  )))
}

export function replaceAllImpl(
  source: string,
  search: string | RegExp,
  replacement: string | ((substring: string, ...args: unknown[]) => string),
): string {
  if (search instanceof RegExp) {
    if (!search.global)
      throw new TypeError('String.prototype.replaceAll called with a non-global RegExp')
    return source.replace(search, replacement as string)
  }
  const escaped = String(search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return source.replace(new RegExp(escaped, 'g'), replacement as string)
}

export function queueMicrotaskImpl(callback: () => void): void {
  if (typeof callback !== 'function')
    throw new TypeError('The callback argument must be a function')
  Promise.resolve().then(callback)
}

export function replaceChildrenImpl(this: Node, ...nodes: Array<Node | string>): void {
  while (this.firstChild)
    this.removeChild(this.firstChild)
  ;(this as unknown as ParentNode).append(...nodes)
}

export function getAnimationsImpl(): Animation[] {
  return []
}

export function arrayAtImpl<T>(this: ArrayLike<T>, index: number): T | undefined {
  const length = this.length
  const relative = Math.trunc(index) || 0
  const position = relative < 0
    ? length + relative
    : relative
  return position < 0 || position >= length
    ? undefined
    : this[position]
}

export function stringAtImpl(this: string, index: number): string | undefined {
  const relative = Math.trunc(index) || 0
  const position = relative < 0
    ? this.length + relative
    : relative
  return position < 0 || position >= this.length
    ? undefined
    : this[position]
}

export function toSortedImpl<T>(this: T[], compareFn?: (a: T, b: T) => number): T[] {
  return this.slice().sort(compareFn)
}

export function toReversedImpl<T>(this: T[]): T[] {
  return this.slice().reverse()
}

export function toSplicedImpl<T>(this: T[], start: number, deleteCount?: number, ...items: T[]): T[] {
  const copy = this.slice()
  if (deleteCount === undefined)
    copy.splice(start, 0, ...items)
  else
    copy.splice(start, deleteCount, ...items)
  return copy
}

export function arrayWithImpl<T>(this: T[], index: number, value: T): T[] {
  const copy = this.slice()
  const relative = Math.trunc(index) || 0
  const position = relative < 0
    ? copy.length + relative
    : relative
  if (position < 0 || position >= copy.length)
    throw new RangeError('Invalid index')
  copy[position] = value
  return copy
}

export function findLastImpl<T>(this: T[], predicate: (value: T, index: number, array: T[]) => unknown, thisArg?: unknown): T | undefined {
  for (let index = this.length - 1; index >= 0; index--) {
    if (predicate.call(thisArg, this[index]!, index, this))
      return this[index]
  }
  return undefined
}

export function findLastIndexImpl<T>(this: T[], predicate: (value: T, index: number, array: T[]) => unknown, thisArg?: unknown): number {
  for (let index = this.length - 1; index >= 0; index--) {
    if (predicate.call(thisArg, this[index]!, index, this))
      return index
  }
  return -1
}

export function blobArrayBufferImpl(this: Blob): Promise<ArrayBuffer> {
  return new Response(this).arrayBuffer()
}

export function blobTextImpl(this: Blob): Promise<string> {
  return new Response(this).text()
}

export class WeakRefShim<T extends object> {
  private readonly target: T

  constructor(target: T) {
    this.target = target
  }

  deref(): T {
    return this.target
  }
}

export class FinalizationRegistryShim<T> {
  register(_target: T, _heldValue: unknown, _unregisterToken?: object): void {}
  unregister(_unregisterToken: object): void {}
}

export class AggregateErrorShim extends Error {
  readonly errors: unknown[]

  constructor(errors: Iterable<unknown>, message = '') {
    super(message)
    this.name = 'AggregateError'
    this.errors = Array.from(errors)
  }
}

type MarginSide = 'marginLeft' | 'marginRight' | 'marginTop' | 'marginBottom'

interface AppliedMargin {
  side: MarginSide
  previous: string
}

const gapMargins = new WeakMap<Element, AppliedMargin[]>()

function gapPixels(value: string): number {
  return Math.max(0, Number.parseFloat(value) || 0)
}

function clearGapMargins(element: Element): void {
  const applied = gapMargins.get(element)
  if (!applied)
    return
  for (const margin of applied)
    (element as HTMLElement).style[margin.side] = margin.previous
  gapMargins.delete(element)
}

function applyGapMargin(element: Element, side: MarginSide, gap: number): void {
  const target = element as HTMLElement
  const previous = target.style[side]
  const base = gapPixels(getComputedStyle(element)[side])
  target.style[side] = `${base + gap}px`
  const applied = gapMargins.get(element) ?? []
  applied.push({ side, previous })
  gapMargins.set(element, applied)
}

function flexGapSupported(): boolean {
  const probe = document.createElement('div')
  probe.style.cssText = 'display:flex;gap:10px;position:absolute;top:-9999px;left:-9999px'
  const first = document.createElement('div')
  const second = document.createElement('div')
  first.style.cssText = 'width:10px;height:10px'
  second.style.cssText = 'width:10px;height:10px'
  probe.append(first, second)
  ;(document.body ?? document.documentElement).append(probe)
  const supported = second.offsetLeft - first.offsetLeft - first.offsetWidth >= 10
  probe.remove()
  return supported
}

function applyFlexGap(container: Element): void {
  const style = getComputedStyle(container)
  if (style.display !== 'flex' && style.display !== 'inline-flex')
    return

  const children = Array.from(container.children)
  for (const child of children)
    clearGapMargins(child)

  const columnGap = gapPixels(style.columnGap)
  const rowGap = gapPixels(style.rowGap)
  if (columnGap === 0 && rowGap === 0)
    return

  const direction = style.flexDirection
  const isRow = direction.startsWith('row')
  const isReverse = direction.endsWith('reverse')
  const wraps = style.flexWrap !== 'nowrap'
  const mainGap = isRow ? columnGap : rowGap
  const crossGap = isRow ? rowGap : columnGap
  const mainStart: MarginSide = isRow ? 'marginLeft' : 'marginTop'
  const mainEnd: MarginSide = isRow ? 'marginRight' : 'marginBottom'

  if (!wraps) {
    for (const child of children.slice(1))
      applyGapMargin(child, isReverse ? mainEnd : mainStart, mainGap)
    return
  }

  const positions = children
    .map(child => ({
      child,
      rect: child.getBoundingClientRect(),
    }))
    .filter(position => position.rect.width > 0 || position.rect.height > 0)

  if (isRow) {
    const lines: Array<{ top: number, bottom: number, items: typeof positions }> = []
    for (const position of positions) {
      const line = lines.find(candidate => position.rect.top < candidate.bottom - 1 && position.rect.bottom > candidate.top + 1)
      if (line) {
        line.items.push(position)
        line.top = Math.min(line.top, position.rect.top)
        line.bottom = Math.max(line.bottom, position.rect.bottom)
      }
      else {
        lines.push({
          top: position.rect.top,
          bottom: position.rect.bottom,
          items: [position],
        })
      }
    }
    lines.sort((a, b) => a.top - b.top)
    let lineIndex = 0
    for (const line of lines) {
      const ordered = [...line.items].sort((a, b) => isReverse
        ? b.rect.left - a.rect.left
        : a.rect.left - b.rect.left)
      for (const position of ordered.slice(1))
        applyGapMargin(position.child, isReverse ? mainEnd : mainStart, mainGap)
      if (lineIndex > 0) {
        for (const position of line.items)
          applyGapMargin(position.child, 'marginTop', crossGap)
      }
      lineIndex++
    }
    return
  }

  const columns: Array<{ left: number, right: number, items: typeof positions }> = []
  for (const position of positions) {
    const column = columns.find(candidate => position.rect.left < candidate.right - 1 && position.rect.right > candidate.left + 1)
    if (column) {
      column.items.push(position)
      column.left = Math.min(column.left, position.rect.left)
      column.right = Math.max(column.right, position.rect.right)
    }
    else {
      columns.push({
        left: position.rect.left,
        right: position.rect.right,
        items: [position],
      })
    }
  }
  columns.sort((a, b) => a.left - b.left)
  let columnIndex = 0
  for (const column of columns) {
    const ordered = [...column.items].sort((a, b) => isReverse
      ? b.rect.top - a.rect.top
      : a.rect.top - b.rect.top)
    for (const position of ordered.slice(1))
      applyGapMargin(position.child, isReverse ? mainEnd : mainStart, mainGap)
    if (columnIndex > 0) {
      for (const position of column.items)
        applyGapMargin(position.child, 'marginLeft', crossGap)
    }
    columnIndex++
  }
}

function installFlexGapFallback(): void {
  if (typeof document === 'undefined' || flexGapSupported())
    return

  const known = new Set<Element>()
  const pending = new Set<Element>()
  let scheduled = false

  const isFlex = (element: Element): boolean => {
    const display = getComputedStyle(element).display
    return display === 'flex' || display === 'inline-flex'
  }

  const schedule = (element: Element): void => {
    pending.add(element)
    if (scheduled)
      return
    scheduled = true
    requestAnimationFrame(() => {
      scheduled = false
      const batch = [...pending]
      pending.clear()
      for (const container of batch) {
        if (!container.isConnected)
          continue
        known.add(container)
        applyFlexGap(container)
      }
    })
  }

  const scan = (root: Element): void => {
    if (isFlex(root))
      schedule(root)
    for (const element of root.querySelectorAll('*')) {
      if (isFlex(element))
        schedule(element)
    }
  }

  const scheduleAncestors = (element: Element | null): void => {
    let current = element
    for (let depth = 0; current && depth < 6; depth++) {
      if (isFlex(current))
        schedule(current)
      current = current.parentElement
    }
  }

  new MutationObserver((records) => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === 1) {
          scan(node as Element)
          scheduleAncestors((node as Element).parentElement)
        }
      }
    }
  }).observe(document.documentElement, { childList: true, subtree: true })

  window.addEventListener('resize', () => {
    for (const container of known) {
      if (container.isConnected)
        schedule(container)
      else
        known.delete(container)
    }
  })

  const initialScan = () => scan(document.body ?? document.documentElement)
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', initialScan)
  else
    initialScan()
}

function installChrome70Polyfills(): void {
  defineMissing(globalObject, 'globalThis', globalObject)
  defineMissing(globalObject as any, 'queueMicrotask', queueMicrotaskImpl)
  defineMissing(globalObject as any, 'WeakRef', WeakRefShim)
  defineMissing(globalObject as any, 'FinalizationRegistry', FinalizationRegistryShim)
  defineMissing(globalObject as any, 'AggregateError', AggregateErrorShim)

  defineMissing(Object, 'fromEntries', fromEntriesImpl)
  defineMissing(Object, 'hasOwn', hasOwnImpl)
  defineMissing(Promise, 'allSettled', allSettledImpl)
  defineMissing(String.prototype, 'replaceAll', function (this: string, search: string | RegExp, replacement: string | ((substring: string, ...args: unknown[]) => string)) {
    return replaceAllImpl(String(this), search, replacement)
  })

  defineMissing(Array.prototype, 'at', arrayAtImpl)
  defineMissing(Array.prototype, 'toSorted', toSortedImpl)
  defineMissing(Array.prototype, 'toReversed', toReversedImpl)
  defineMissing(Array.prototype, 'toSpliced', toSplicedImpl)
  defineMissing(Array.prototype, 'with', arrayWithImpl)
  defineMissing(Array.prototype, 'findLast', findLastImpl)
  defineMissing(Array.prototype, 'findLastIndex', findLastIndexImpl)
  defineMissing(String.prototype, 'at', stringAtImpl)

  if (typeof Blob !== 'undefined') {
    defineMissing(Blob.prototype, 'arrayBuffer', blobArrayBufferImpl)
    defineMissing(Blob.prototype, 'text', blobTextImpl)
  }

  if (typeof Element !== 'undefined') {
    for (const constructor of [Element, Document, DocumentFragment]) {
      defineMissing(constructor.prototype, 'replaceChildren', replaceChildrenImpl)
    }
    defineMissing(Element.prototype, 'getAnimations', getAnimationsImpl)
    defineMissing(Document.prototype, 'getAnimations', getAnimationsImpl)
    if (typeof ShadowRoot !== 'undefined')
      defineMissing(ShadowRoot.prototype, 'getAnimations', getAnimationsImpl)
  }

  installFlexGapFallback()
}

installChrome70Polyfills()
