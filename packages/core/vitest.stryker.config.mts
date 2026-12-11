import { defineConfig } from 'vitest/config'
import { baseConfig, jsdomProject } from './vitest.shared.mts'

export default defineConfig({
  ...baseConfig,
  test: {
    globals: true,
    ...jsdomProject.test,
  },
})
