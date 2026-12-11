export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: {
    configFile: 'vitest.stryker.config.mts',
  },
  mutate: [
    'src/audio/ring-buffer.ts',
    'src/audio/compositor-array.ts',
    'src/proto/pb-utils.ts',
    'src/proto/pb-msg-header.ts',
  ],
  reporters: ['clear-text', 'progress'],
  thresholds: { high: 95, low: 90, break: 90 },
  ignoreStatic: true,
  timeoutMS: 15_000,
  concurrency: 2,
}
