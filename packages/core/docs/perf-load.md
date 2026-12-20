# Cold-load benchmark

`scripts/load-bench.ts` measures what a browser pays before the SDK is usable:

```bash
pnpm -C packages/core run build
pnpm -C packages/core run bench:load
```

The harness serves `dist` over HTTP with gzip, drives Chromium through Playwright, applies Fast 3G network conditions (1.6 Mbps down, 750 kbps up, 150 ms RTT) and 4x CPU throttling, then times a dynamic `import('/sdk.mjs')` in a blank page. Each run uses a fresh browser context, so nothing is cached between runs. It prints the per-run samples, the median transfer size and the decoded body size as JSON.

## Result

| Metric                 | Before                          | After                           | Delta  |
| ---------------------- | ------------------------------- | ------------------------------- | ------ |
| Load, median of 5 runs | 3,444 ms (range 3,438 to 3,496) | 2,338 ms (range 2,332 to 2,343) | -32.1% |
| Transfer               | 585 KB                          | 398 KB                          | -32.0% |
| Decoded                | 4,846 KB                        | 4,134 KB                        | -14.7% |
| Gzip bundle            | 597 KB                          | 406 KB                          | -32.0% |

## What changed

- `ali-oss` (1.49 MB of source, 666 KB minified) is now a dynamic `import('ali-oss')` in `src/main/ali-oss.ts` and an external in the rspack build. The generated `sdk.mjs` contains `import("ali-oss")` and no ali-oss code. Bundlers resolve it into their own on-demand chunk; the website's production build emits `aliyun-oss-sdk-*.js` and Vite's dev pre-bundle emits `aliyun-oss-sdk-*.js` in the dep cache.
- `crypto-js` imports moved from the package barrel to its subpath modules (`crypto-js/md5.js`, `crypto-js/aes.js`, the encoders, ECB mode and zero padding). The barrel pulled in every cipher, hash and padding mode.
- The build cleans stale output while keeping the separately built worklets.

Tradeoff: direct ESM use without a bundler now needs an import map entry for `ali-oss`. Every in-repo and published consumer goes through Vite or another bundler, which resolves the dependency from `node_modules` and splits it on its own.

## Node headless migration (2026-12-11)

After the Node portability changes (fetch-based `loadResource`, the inline
`Network` class, byte-based WAV validation), `pnpm -C packages/core run
bench:load` measured:

| Metric                 | Baseline (this file) | This branch | Delta |
| ---------------------- | -------------------- | ----------- | ----- |
| Load, median of 5 runs | 2,338 ms             | 2,344.8 ms  | +0.3% |
| Transfer               | 398 KB               | 401.1 KB    | +0.8% |
| Decoded                | 4,134 KB             | 4,146.6 KB  | +0.3% |

The deltas sit inside the run-to-run noise; the changes touch the init path
(`weila_init`), which the dynamic-import benchmark does not time. No regression.

## Inline network transport (2026-12-20)

The Web Worker was removed; the inline `Network` class is the only transport.
The worker path cost far more than a message hop: the inline worker loader
compiled the module into a child bundle that imported `utils.ts`, whose
top-level `WL` import pulled the whole protobuf schema, and inlined that as a
2.42 MB escaped string inside `sdk.mjs` (57% of the bundle). `pnpm -C
packages/core run bench:load` measured:

| Metric                 | Baseline (this file) | This branch | Delta  |
| ---------------------- | -------------------- | ----------- | ------ |
| Load, median of 5 runs | 2,357.2 ms           | 1,538.3 ms  | -34.7% |
| Transfer               | 401.3 KB             | 246.6 KB    | -38.6% |
| Decoded                | 4,146.8 KB           | 1,785.1 KB  | -57.0% |

`dist/sdk.mjs` is 4,246,310 bytes raw / 409,607 bytes gzip -9 before and
1,827,885 raw / 251,022 gzip -9 after. Framing bytes (header parse + slice)
was the worker's only job, and `ServiceMessage.decode` already ran on the main
thread in `WeilaNetworkGateway`; the inline class removes the structured-clone
copy in both directions as well.

## Why the number is what it is

At 1.6 Mbps, 398 KB takes about 1.99 s to transfer, and 585 KB takes about 2.93 s. Transfer is about 85% of the measured load in both runs, so the limiter is bandwidth, not parse or execute time. The measured saving (1.11 s) is slightly larger than the bandwidth arithmetic predicts (0.94 s), which is consistent with also parsing and executing 712 KB fewer bytes under 4x CPU throttling.

What the number is not measuring: login, network setup, worklet loading or index opens. It stops when the module finishes evaluating. Further gains need fewer bytes, not faster code.

## Consumer check

- `pnpm run build:web` succeeds; the website entry chunk has zero `x-oss-` occurrences and the 664 KB `aliyun-oss-sdk-*.js` chunk sits beside it.
- The Vite dev pre-bundle rewrites the dynamic import to `./aliyun-oss-sdk-*.js`, which the dev server serves with a 200.
- `tests/dist-smoke.spec.ts` fails if `dist/sdk.mjs` ever contains ali-oss or stops emitting the dynamic import.
