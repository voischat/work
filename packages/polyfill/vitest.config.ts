import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    name: 'jsdom',
    environment: 'jsdom',
    include: ['src/**/*.spec.ts'],
  },
})
