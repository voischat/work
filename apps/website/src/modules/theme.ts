import type { UserModule } from '~/types'
import { useLocalStorage, useMediaQuery } from '@vueuse/core'
import { computed, watchEffect } from 'vue'

export type ThemeOverride = 'light' | 'dark'

const THEME_STORAGE_KEY = 'theme'
const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)'

const override = useLocalStorage<ThemeOverride | null>(THEME_STORAGE_KEY, null)
const prefersDark = useMediaQuery(DARK_MEDIA_QUERY)

const system = computed<ThemeOverride>(() => prefersDark.value ? 'dark' : 'light')
const resolved = computed<ThemeOverride>(() => override.value ?? system.value)

function toggle() {
  const target = resolved.value === 'dark'
    ? 'light'
    : 'dark'
  override.value = target === system.value
    ? null
    : target
}

export function useTheme() {
  return { override, system, resolved, toggle }
}

export const install: UserModule = () => {
  watchEffect(() => {
    if (typeof document !== 'undefined')
      document.documentElement.classList.toggle('dark', resolved.value === 'dark')
  })
}
