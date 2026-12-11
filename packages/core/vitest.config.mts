import { defineConfig } from 'vitest/config'
import { baseConfig, headlessProject, jsdomProject } from './vitest.shared.mts'

export default defineConfig({
  ...baseConfig,
  test: {
    globals: true,
    projects: [jsdomProject, headlessProject],
  },
})
