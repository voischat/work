# AGENTS.md - @vois/weila-sdk-node

The Node face of the Weila SDK. `src/node-host.ts` composes the environment-neutral
runtime (`createWeilaCore(audio, ring)` from `@vois/weila-sdk-runtime/main/core`,
ports required) and `src/no-audio.ts` is the honest default: every audio call
resolves `false` or `0`, never throws, never hangs, so `weila_audioInit()` reports
"no audio in this environment" and a talk request terminates through the FSM error
path instead of waiting.

## Composition contract

- `createNodeCoreHost(options)` takes optional `audio`/`ring` (`WL_AudioPort` /
  `WLRingPlayer` from `@vois/weila-sdk-runtime/main/ptt-fsm`); absent ports fall
  back to `noAudio`/`noRing`.
- Consumers that need REAL audio pass core's concretions: only
  `packages/core` builds `WLAudio`/`WeilaRingPlayer` (browser-only). Today the
  headless integration specs do exactly that — `tests/headless/integration/real-audio.ts`
  stubs the browser globals (`stubAudioGlobals`, `stubRingDocument` from core's
  `src/audio/audio-fakes`) and constructs the real concretion, so the ptt /
  audio-failure / audio-prefetch scenarios keep exercising the real audio path
  under Node. Every other spec and the peer worker run on the NoAudio default.
- Cross-package imports reach core's source and shared integration infra through
  relative paths (`../../../../core/tests/integration/...`, `../../../../core/src/...`);
  `tests/integration/.env.integration` stays in `packages/core` and is read from there.

## Testing

`pnpm -C packages/core-node exec vitest run` runs the headless tier only
(`environment: 'node'`, `fileParallelism: false` — one account per client type).
`tests/headless/cli.smoke.spec.ts` and `node-bundle.smoke.spec.ts` need
`dist/node.mjs`; they skip while it is absent. The suites share one backend
account with the Chromium tier in `packages/core/tests/integration` — do not run
both tiers in parallel.

## Build

`pnpm run build` emits `dist/node.mjs` (rspack, `target: node`, wav/wasm inlined
as data URLs, `ali-oss` kept external) plus its own declarations via tsrs,
renamed to the bundle-paired `dist/node.d.mts` so both package consumers and
`dist/node.mjs` file imports resolve real types. No DefinePlugin: `process.env.*`
reads stay runtime. Published `dependencies` mirror core's split: `ali-oss` (the
runtime external) plus `long`/`protobufjs`/`xstate` for the reachable declaration
graph; `crypto-js`/`dexie`/`tiny-emitter`/`tiny-pinyin` are devDependencies.
The
release wiring (tag-driven publish) arrives in a later unit; the package already
mirrors core's `"private": false`.
