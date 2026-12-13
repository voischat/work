export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: {
    configFile: 'vitest.config.mts',
  },
  mutate: ['src/proto/pb-utils.ts', 'src/proto/pb-msg-header.ts'],
  reporters: ['clear-text', 'progress'],
  thresholds: { high: 95, low: 90, break: 90 },
  ignoreStatic: true,
  timeoutMS: 15_000,
  concurrency: 2,
} satisfies import('@stryker-mutator/core').Config
