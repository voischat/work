import type { TableKey } from './tableModel'

export function toggleKey(keys: TableKey[], key: TableKey, checked: boolean): TableKey[] {
  return toggleKeys(keys, [key], checked)
}

export function toggleKeys(keys: TableKey[], targets: TableKey[], checked: boolean): TableKey[] {
  if (!checked)
    return keys.filter(key => !targets.includes(key))

  const next = [...keys]

  for (const target of targets) {
    if (!next.includes(target))
      next.push(target)
  }

  return next
}

export function includesAll(keys: TableKey[], targets: TableKey[]): boolean {
  return targets.length > 0 && targets.every(target => keys.includes(target))
}
