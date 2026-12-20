# AGENTS.md - Weila SDK Development Guide

微喇网页SDK (Weila Web SDK): a TypeScript SDK for WebSocket networking, audio processing, protobuf messaging and IndexedDB storage.

## Testing

`TESTING.md` is the contract. Core adds `docs/bug-property-map.md` (every historical fix mapped to its invariant and test) and `docs/invariants.md` (what is proven, tested or refuted). Property tests live beside the module as `*.property.spec.ts` and use fast-check's named exports; add one when a bug fix can be stated as a general rule. Behavior tests are `*.behavior.spec.ts`, functional tests `*.functional.spec.ts`, with fakes only at system boundaries.

The built bundle is smoke-tested in Chromium with Playwright (`pnpm test:dist`). The real-backend suites run with `pnpm test:integration` (Chromium, `tests/integration`) and headless (`packages/core-node/tests/headless`, run inside `pnpm -C packages/core-node test`), both skipping when `.env.integration` is absent. Both execute the shared scenario registry `tests/integration/scenarios/` through environment-aware runners; capabilities (`crossAccount`, `realMic`, `audioSystem`) decide which scenarios each tier runs. The headless tier composes the runtime in plain Node through `@vois/weila-sdk-node`, injecting this package's real audio concretion for the audio scenarios and running everything else on the NoAudio default, with the peer account in a worker thread; `packages/cli` consumes the same Node face. `tests/headless/audio.smoke.spec.ts` and `tests/headless/core-init.smoke.spec.ts` stay here and exercise the zero-arg browser composition. `pnpm run mutation` runs Stryker over the audio helpers (`packages/core` and `packages/core-runtime` cover audio and proto respectively); add a test before adding a branch to those files.

## Structure

Services are factories (`createLoginModule(coreInterface)`, `createSessionModule(coreInterface, audio, ring)`, and so on). `createWeilaCore()` composes them and returns the public API object; `WeilaCore` is a type, not a class. Do not reintroduce classes for domain services. Keep resource wrappers (Dexie, AudioWorklet, WLAudio, the `Network` transport) as classes. The audio boundary is inverted: `ptt-fsm` owns the `WL_AudioPort`/`WLRingPlayer` ports and never imports the audio concretions — the composition root constructs `WLAudio` and `WeilaRingPlayer`: the environment-neutral service tree lives in `packages/core-runtime`, whose `createWeilaCore(audio, ring)` takes the ports, `src/core.ts` here is the zero-arg browser composition, and `packages/core-node` is the Node composition (`createNodeCoreHost`, NoAudio default).

`src/fsm/machines.ts` defines the machines. `src/main/main-fsm-host.ts` and `src/main/ptt-fsm.ts` build them with factory functions (`createMainFsmMachine`, `createPttFsm`), not classes. Keep playback and login state in the machine context; do not reintroduce host fields or a pointer back to the host.

Instance scope decision (2026-12-20): the SDK intentionally keeps ONE instance per page — one user DB, one socket, one seq space. `WeilaDB` (singleton), `WeilaMsgHeader.globalSeqNum`, and `WLConfig`'s module config list stay process-global on purpose: per-user IndexedDB and the page-wide socket are process-level resources, and cross-instance seq sharing is harmless because seq correlation happens per-socket/per-dispatcher. The tractable module state is instance-scoped: the PTT burst seq lives on the `PttFsmController` (`nextSeq()`/`peekSeq()`) and the ring player is a factory (`createWeilaRingPlayer()`) closing over its own audio element and cache. Multi-instance composition is out of scope until a consumer asks; do not re-litigate the remaining globals without a consumer that needs it.

Imports inside the package use relative paths (the path aliases were removed: declaration emit and every consumer resolve them natively); imports into `packages/core-runtime` use the `@vois/weila-sdk-runtime/<subpath>` specifier, and every consumed subpath must exist in its exports map.

The network transport is the inline `Network` class in `packages/core-runtime/src/main/network.ts`, shared by the browser and Node faces. Decision (2026-12-20): the Web Worker was removed because framing bytes (header parse + slice) was its only job — `ServiceMessage.decode` already ran on the main thread in `WeilaNetworkGateway`, and every frame paid a structured clone both directions. Worklets use `.worklet.ts`; `rspack.worklets.config.mts` builds each as a standalone IIFE and `worklet-inline-loader.ts` embeds it as a Blob URL factory.

`ali-oss` stays externalized and dynamically imported so it never enters the eager bundle; `tests/dist-smoke.spec.ts` fails if it reappears in `dist/sdk.mjs`, and `pnpm run bench:load` measures cold load in Chromium under Fast 3G and 4x CPU throttling. Record load changes in `docs/perf-load.md`.

Published `dependencies` hold only what the tarball itself needs: `ali-oss` (the runtime external) plus `long`, `protobufjs` and `xstate`, whose types the reachable declaration graph imports (`core.d.ts` → `internal-data.d.ts`/`pb-wrapper-data.d.ts` → `weilapb.d.ts`/`long`, and `core.d.ts` → `ptt-fsm.d.ts`/`machines.d.ts` → `xstate`). `crypto-js`, `dexie`, `tiny-emitter` and `tiny-pinyin` are build-time only (devDependencies). `scripts/declaration-consumption.spec.ts` compiles a consumer against the dist file layout with `skipLibCheck: true` — it proves the declaration graph is self-contained, NOT that the trimmed dependency closure suffices; the dependency-closure proof is the empty-directory `npm install` of the packed tarball plus a consumer import (run it when touching this manifest).

`packages/core/.env` must not exist. The SDK bundle must not embed app credentials; consumers pass `appId` and `appKey` to `weila_init`. The optional `APPID`, `APPKEY` and `WSS` values `rspack.config.mts` reads from a gitignored `.env` exist only for local builds and reach code through `process.env.VARIABLE_NAME`.

## Code style

- Do not prefix file names with `weila_` or suffix them with `module`.
- Variables and functions are `camelCase`; classes, interfaces and types are `PascalCase`; constants and enums are `SCREAMING_SNAKE_CASE`; Weila-specific types carry the `WL_` prefix.
- Import order: external libraries, then internal types/interfaces, then internal modules; do not alphabetize within groups.
- Annotate function parameters and return types. Prefer `interface` for object shapes and `type` for unions/intersections. Avoid `as any` and `@ts-ignore`; declare loader-produced modules in a `loader-modules.d.ts` file instead.
- Class methods use the `function` keyword with visibility modifiers; callbacks and inline functions use arrow functions; prefer `async/await` over raw Promises.
- Errors: wrap async operations in try/catch, log with `log.error()` before rejecting or throwing, and reject with `Promise.reject(new Error(message))`. Use the structured message form `"RET_CODE:${code}-MESSAGE:${msg}:END"` and standard `Error` objects, not custom error classes.
- No `console.log`; use `createLogger` from `log/logger`.

## Common tasks

- **New service**: create `src/main/<feature>.ts` (no `module` suffix), export a factory that takes `WL_CoreInterface`, wire it in `core.ts`, and re-export the public API in `sdk.ts`.
- **Protobuf**: edit `src/proto/proto_raws/`, regenerate `weilapb.js` and `weilapb.d.ts`, then update the `src/proto/pb-*.ts` wrappers if the message shape changed.
- **Database table**: define the `WL_IDb` interface in `src/database/db-data.ts`, extend `WeilaDB` in `src/database/db.ts`, and query through Dexie (`.where()`, `.toArray()`, `.put()`).
- **Legacy data migrations**: `repairLegacyServiceMsgDatas` and `migrateServiceSessionsToTable` run once per user DB, gated by the `SETTING_LEGACY_MIGRATIONS_DONE` settings row written after both succeed (a failure leaves no marker and retries next init). Accepted edge: an upgrade → downgrade → upgrade skips re-migration on the second upgrade because the first marker persists — the same family as the no-fresh-DB-fast-path decision; revisit only with a consumer that downgrades in production.
  ||||||| parent of f1c4f28c (refactor(core-runtime): drop the dead guards from the db version probe and record why it stays)
- **DB version probe**: the `readInstalledSchemaVersion` pre-open probe in `packages/core-runtime/src/database/db.ts` stays (audited 2026-12-20 against dexie 4.4.7) because Dexie does not refuse downgrades: `dexieOpen` catches the browser's native `VersionError` and re-opens without a version, and a `verifyInstalledSchema` mismatch then enters `schemaPatchMode`, where `patchCurrentVersion`/`runUpgraders` create missing tables and bump the native version — so without the probe a downgrade would silently mutate a newer database. The probe's versionless open is the only side-effect-free reader of the installed logical version (`$meta` key `version`, else `floor(native/10)`, the same convention as Dexie's `getExistingVersion`), letting `WeilaDB.init` throw the pinned `Refusing to downgrade` `VersionError` before anything opens. Its `blocked` listener and post-error `settled` guard were deleted as provably dead: a versionless open requests no version change, so `blocked` cannot fire, and one `IDBRequest` never fires `success` after `error`.

## Integration

Vue 2/3, React and UniApp integration notes and the proxy setup live in `.claude/skills/weilasdk-integration/`.
