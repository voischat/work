# Node headless testing for @vois/weila-sdk-core

Status: plan, not yet executed. Written 2026-12-11 on branch `core-node-headless-testing`.

## Goal

Run the real SDK composition (`createWeilaCore()`) in plain Node with no browser and no
jsdom, so integration scenarios drive the real backend headless. The payoff is a fast
integration tier (no Chromium launch per test), a CI-runnable headless smoke, and
coverage of `main/core.ts`, which today has no test that imports it.

## Where things stand

- The only paths that execute the composition are the Chromium-based suites:
  `tests/dist-smoke.spec.ts` and `tests/integration/*`. No test imports `main/core`.
- The integration tier is broken on `main` right now. Playwright 1.59 rejects the
  fixture signature `async (_fixtures, use) =>` in worker-scoped fixtures
  ("First argument must use the object destructuring pattern"). Commit f7a83cfa fixed
  this once; a later commit reverted it. PR1 restores it.
- Node 24 (the CI and local runtime) ships `WebSocket`, `fetch`, `Blob`,
  `MessageEvent`, `EventTarget`, `atob`/`btoa` natively. The gap list in
  `src` is short: only 13 files touch browser globals.

## Prototype evidence (measured on this branch)

The spike changes (now staged as PR1) plus a scratch spec
(`tests/headless/node-core.prototype.spec.ts`, environment `node`,
`fake-indexeddb/auto`, resources injected as `data:` URLs through the public
`setConfigData`) prove:

- `weila_init` resolves `true` in Node in ~60 ms (FSM loadResource over `data:` URLs
  via undici fetch, config cached in fake-indexeddb).
- `weila_login` against `wss://api.voischat.cn/voischat/bridge` over Node's native
  WebSocket resolves with user info and token in ~140 ms; `weila_logout` is clean.
- All 243 existing jsdom tests stay green with the spike changes; `rspack build`,
  declarations, `tsrs` typecheck, and `pnpm test:dist` (6/6) pass.
- Session sync returned an empty list for the test account on 2026-12-11. The server
  answered correctly (both types, `latestUpdated` set). The Chromium harness
  (`login.spec.ts`) times out on `waitForSessions` the same day, so Node and Chromium
  behave identically and the account simply has no sessions right now. PR6's suite
  can bootstrap sessions with `weila_startNewSession` against the peer account, whose
  credentials the env file carries.

## Approach

1. **Network runs inline in Node.** `Network` takes its worker scope as an optional
   constructor argument (default: the `self` scope, as today). When no scope exists it
   exposes the Worker-like facade `core.ts` already calls (`addEventListener`,
   `postMessage`) and dispatches outgoing events on an internal `EventTarget`. The
   rspack build keeps the inline Web Worker: `worker-rspack-loader` replaces the
   module wholesale, so an explicit `export default Network` in source is inert in
   dist and supplies the default import vitest needs. (Boundary discipline. The
   boundary is the `WL_NetworkEvent` port, not the Worker.)
2. **Resource loading becomes isomorphic.** `WLConfig.fetchUrl` uses `fetch` (XHR is
   absent in Node; Chrome 70 has fetch) and always returns bytes. WAV validation runs
   on bytes and the data URL is built with `btoa` chunks. The whole Blob/FileReader
   path disappeared; `Blob.prototype.arrayBuffer()` needed Chrome 76+, so the byte
   path is strictly more compatible than what it replaced. (Subtract before you add.)
3. **Audio stays browser-only.** Headless tests stub the audio boundary
   (`AudioContext`, `AudioWorkletNode`, `navigator.mediaDevices`) with the same fakes
   the behavior specs already use. `weila_sendAudioMsgByData` bypasses audio entirely,
   so message tests need no audio fake. Ring playback constructs its `<audio>` lazily
   inside `playRing`, so import and init are safe.
4. **Tests run through vitest projects: `src` specs stay jsdom, `tests/headless/**`
   runs `environment: 'node'` with `fake-indexeddb/auto`.** Stryker gets its own
   jsdom-only config (`vitest.stryker.config.mts`) because it would otherwise spin the
   headless project per mutant.
5. **Core ships a Node build.** `rspack.node.config.mts` compiles `sdk.ts` with
   target `node`, no worker loader (the inline Network runs), no DefinePlugin (env
   stays runtime), and wav/wasm assets inlined as data URLs (loadResource needs no
   server). It emits `dist/node.mjs` behind the `@vois/weila-sdk-core/node` export.
   The CLI consumes it; CI smoke can too.
6. **The CLI is the comprehensive test driver.** `packages/cli` (cac 7) maps the
   common flows to commands and exposes everything else through `call` and a REPL.
   Every one-shot command runs a full init→login→operate→logout cycle; state lives in
   fake-indexeddb memory, so nothing persists between invocations.
7. **Cross-account receive uses a second core in a `worker_thread`.** One process
   means one fake-indexeddb; two cores would share it. A thread gets its own globals.

## PRs in landing order

```
PR1 (portability) ──> PR2 (node bundle) ──> PR3 (cli) ──> PR4 (headless lane) ──> PR5 (audio fakes) ──> PR6 (integration suite) ──> PR7 (retire Chromium tier?)
```

All PRs branch from trunk; each depends on the previous. PR1 through PR4 are already
implemented on this branch (verification boxes below are re-run per PR when the
branch is split).

### PR1 `core-node-portability` — the source runs in Node

- [ ] Depends on: nothing.
- Files: `src/main/network.worker.ts`, `src/main/core.ts` (drops the
  `oxlint-disable import/default` pair), `src/main/config.ts`,
  `src/main/config.behavior.spec.ts`, `src/proto/pb-utils.ts`,
  `tests/integration/fixtures.ts`, `oxlint.config.ts`,
  `packages/oxlint-config/src/no-comments.ts` (shebang + block-comment allowance).
- One change: the core source runs in plain Node.
  - `Network` scope injection, inline facade, explicit default export.
  - `fetchUrl` via `fetch`, byte-based WAV validation and `btoa` data URLs; the
    behavior spec stubs `fetch` instead of `XMLHttpRequest`.
  - `pb-utils` uses the global `atob` instead of `window.atob`.
  - Playwright integration fixtures restored to `async ({}, use) =>`.
- Result you see: a node-env spec creates the real core and `weila_init` resolves.
- Verification:
  - [x] Unit: full vitest suite green (243 jsdom tests on trunk).
  - [x] Build: `pnpm run build` (worklets + rspack + declarations) clean.
  - [x] Dist: `pnpm test:dist` green.
  - [x] Live: headless login prototype against the real backend (measured 2026-12-11,
        ~140 ms over Node's native WebSocket).
  - [x] Perf: `pnpm run bench:load` on the final branch: median 2344.8 ms vs the
        2338 ms baseline (+0.3%, inside noise), transfer 401.1 KB vs 398 KB.
        Recorded in `docs/perf-load.md`.

### PR2 `core-node-bundle` — `dist/node.mjs` behind `./node`

- [ ] Depends on: PR1.
- Files: `rspack.node.config.mts` (new), `rspack.config.mts` (browser clean keeps
  `node.mjs`), `package.json` (`build:node` script chained into `build`,
  `./node` export).
- One change: core ships a Node-consumable ESM build.
- Result you see: `node -e "import('@vois/weila-sdk-core/node').then(s => s.createWeilaCore().weila_init()).then(console.log)"`
  prints `true` after a build.
- Verification:
  - [x] Unit: `tests/headless/node-bundle.smoke.spec.ts` green (skips when
        `dist/node.mjs` is absent).
  - [x] Build: browser + node bundles both compile; declarations clean.
  - [x] Dist: `pnpm test:dist` green (browser bundle untouched).
  - [x] Live: the CLI (PR3) runs against the real backend through this bundle.
  - [ ] Perf: bundle size is informational (5.4 MB dev, assets inlined); no budget.

### PR3 `packages/cli` — the cac driver

- [ ] Depends on: PR2.
- Files: new `packages/cli` (`src/cli.ts`, `src/host.ts`, `README.md`), root
  `package.json` (`weila` script), `pnpm-workspace.yaml` (`cac` catalog entry),
  `tests/headless/cli.smoke.spec.ts`.
- One change: `pnpm weila <command> [--json]` drives the real core in Node.
- Result you see: `weila login --json` returns the account's userId and token length
  against the real backend in under a second.
- Verification:
  - [x] Unit: the CLI smoke spec (init without backend always; login+sessions when
        the integration env file exists).
  - [x] Typecheck: `tsrs` clean against the core declarations.
  - [x] Live: init, login, sessions, `call weila_getOnlineFriends` verified against
        the real backend (2026-12-11).
  - [ ] Perf: n/a (not a runtime surface).
- The consumer-type limitation was later fixed at the root: the path aliases
  were removed from the source and the declarations emit with tsrs (see the
  follow-up commits), so consumer types are complete with no workaround.

### PR4 `headless-test-lane` — vitest projects: jsdom + node

- [ ] Depends on: PR1 (PR3 for the CLI smoke).
- Files: `vitest.shared.mts` (new), `vitest.config.mts` (projects),
  `vitest.stryker.config.mts` (new; stryker.config.mjs points at it),
  `playwright.config.ts` (`testIgnore` gains `headless/**`),
  `tests/headless/core-init.smoke.spec.ts`.
- One change: `pnpm -C packages/core test` runs both environments in one invocation.
- Result you see: the smoke specs pass in CI without any secret.
- Verification:
  - [x] Unit: both environments green locally in one run (40 files, 247 tests).
  - [x] Dist: `pnpm test:dist` still green (the ignore pattern works).
  - [x] Live: the `sdk` gates job will run the lane (Node 24, no backend).
  - [x] Perf: lane adds no wall time concern (headless project runs in under a second).

### PR5 `headless-audio-fakes` — the audio boundary fakes move to a shared file

- [x] Depends on: PR2.
- Files: new `src/audio/audio-fakes.ts` (extracted from
  `src/audio/audio-manager.behavior.spec.ts`, which imports it back; `src` keeps the
  fakes inside the tsconfig rootDir), `tests/headless/audio.smoke.spec.ts`.
- One change: one audio fake serves both environments, extended with recorder
  start/stop replies, a getUserMedia stub and a minimal `document` stub for the ring
  player.
- Result you see: `weila_audioInit()` resolves `true` in a node-env spec (measured
  378 ms).
- Verification:
  - [x] Unit: audio-manager behavior spec green against the shared fake (6 tests).
  - [x] Unit: headless audio spec green.
  - [x] Live: PTT talk signaling against the real backend with the fake audio
        (granted/released, ported in PR6's ptt.spec).
  - [x] Perf: n/a (no runtime surface).

### PR6 `headless-integration-suite` — the scenarios port to Node

- [x] Depends on: PR4, PR5.
- Files: `tests/headless/integration/` (`NodeCoreSession` harness, `peer.worker.ts`
  running the peer account in an isolated `worker_thread`, `peer.ts` parent handle,
  and the ported specs: login, sessions, messages, receive, location, ptt,
  audio-failure, audio-prefetch), `tests/integration/env.ts` (env reading shared with
  the Playwright harness), `TESTING.md` and `packages/core/AGENTS.md` tier table.
- One change: the real-backend scenario suite runs headless and skips without
  `tests/integration/.env.integration` (same contract as today). The headless lane
  runs with `fileParallelism: false` — one session per client type means parallel
  files would kick each other.
- Result you see: 8 spec files / 13 tests pass against the real backend, twice on
  2026-12-11.
- Verification:
  - [x] Unit: the lane is green (49 files / 261 tests total).
  - [x] Live: parity run. Headless 8/8 files green twice (17.1 s / 17.1 s). Chromium
        12/14, twice: the two cross-account specs (receive, location) fail because the
        peer's web login kicks the main account's session server-side (duplicate
        client type) and the main core logs out mid-test. The headless tier keeps both
        cores alive across the same scenario, so this failure mode does not exist
        there. The Chromium suite has not been runnable on main since the fixture
        regression, so this breakage predates the migration.
  - [x] Perf: wall time measured, criterion corrected (Explain the Number). The
        planned "headless under half the Chromium time" assumed browser launches
        dominate; they do not (Chromium amortizes one launch across its worker).
        Measured: headless 17.1 s per full run vs Chromium 10.5-10.8 s for its 14
        scenarios. The real saving is CI cost: the headless lane runs in the existing
        `sdk` gate job with no Playwright browser install and no per-scenario browser
        surface.
  - [ ] Operator review: suite layout and the TESTING.md contract change (PR7).

### PR7 `environment-aware-scenario-registry` — resolved by the operator

- [x] Depends on: PR6 parity runs (headless 2x green; Chromium green with the
      documented limitations).
- The operator declined the retire/keep binary and directed an environment-aware
  design instead: ONE scenario registry (`tests/integration/scenarios/`) executed
  by two runners, with a capability matrix (`crossAccount`, `realMic`,
  `audioSystem`) deciding what each tier runs and why it skips the rest.
- Implemented on this branch: the registry, the vitest headless runner, the
  Playwright runner, and the browser-side peer (`peer-browser.ts`, a second
  browser page logged in with the PEER account; the kick only ever concerned
  same-account double logins). Chromium runs 12/13 scenarios (audioSystem-gated
  talk signaling skips; no mic flags on the shared worker), headless runs 14/14.
- The `CoreSession` and `NodeCoreSession` adapters now implement one
  `IntegrationSession` interface. The old `coreAudio` fixture (a second login
  of the same account, which self-kicked) is gone: the recorded-burst scenario
  runs on the core fixture itself, whose Chromium launches carry the
  fake-device microphone flags — a solo login with a synthetic mic. Chromium
  runs the full scenario set (14/14) with `realMic` and `audioSystem` true;
  the headless tier runs 13 plus a `realMic`-gated skip of the recorded burst
  (the fake audio answers control requests but records no frames).
  Follow-up commits: the path aliases were removed at the source (the
  declarations emit with tsrs, consumer types complete with no workaround;
  the CLI's tsconfig paths workaround is gone) and the audio dependency was
  inverted behind ports (`WL_AudioPort`/`WLRingPlayer` owned by `ptt-fsm`,
  only `createWeilaCore` constructs the concretions), which unblocks the
  package-split roadmap below.
- Fixes uncovered while converging: the Playwright harness's `close()` sent an
  explicit logout, which hit whatever session owned the account afterward and
  killed newer workers' cores (removed; the browser close drops the socket).
  The complete declarations surfaced three latent type breakages in the
  website (`WL_IDbSessionExtra` optional-undefined props at two call sites)
  and a vue-tsc instantiation blowup in `useSessions` (shallowRef). The
  typecheck-parity assertion that tsdown resolve TypeScript 6 was dropped:
  tsdown is a first-class core tool running the core's TypeScript 7, with
  `api:snapshot` pinning the declarations it emits.

## Unproven

1. **PTT recorded-burst delivery outside Chromium.** The scenario automates in
   Chromium through the synthetic microphone (verified: 1.7 s, frameCount ≥ 25
   stored). The headless fake audio records no frames, so that tier skips it.
2. **`ali-oss` upload in Node** — not planned; headless tests inject a fake
   `fileUploader`. The upload path stays Chromium-covered by dist-smoke only.
3. **Chrome 70 runtime behavior of fetch-based `loadResource`** — the static gate
   PASSed on the final branch; the full skill run (driving the console on a real
   Chromium 70) remains scheduled insurance.
4. **The two post-merge simplifications** — DONE (merged as 9f5c538a):
   `createNodeCoreHost` is the shared host and the smoke specs share the
   resource helper. The remaining open item in this space is the
   declaration-tarball honesty note in the split section below.

## Roadmap

### The package split — DONE

Both triggers fired (the audio inversion had landed; `packages/tui` became the
real Node consumer). The split shipped on the `core-package-split` branch as
three packages with one-way boundaries:

- `packages/core-runtime` (`@vois/weila-sdk-runtime`, private) — everything
  environment-neutral: database, fsm, log, main services, proto, sdk-data/
  sdk-log, `audio-data.ts`, and the default assets. Consumed as workspace
  source (the `packages/shared` pattern), never built, never published.
  `createWeilaCore(audio, ring)` takes both ports as required parameters.
- `packages/core` (`@vois/weila-sdk-core`, unchanged name and export face) —
  the audio concretion, worklets, and the zero-arg browser composition root.
  ui/website/playground did not change.
- `packages/core-node` (`@vois/weila-sdk-node`) — `createNodeCoreHost` with
  injectable `audio`/`ring` options behind an honest NoAudio default (every
  call resolves false/0, never hangs); `tests/headless/` moved here; the CLI
  consumes this face; a release tag row exists.

Measured effect: the node bundle dropped from 5,449,368 B to 5,243,292 B
(-206 KB, the browser audio concretion: worklet blob factories, mic path,
WLAudio — verified by marker grep, not inference); the opus decode path stays
because audio-message receive needs it. Equivalence held: same per-file test
results, same mutation scores (core audio 93.94, runtime proto 92.59), and
the api:snapshot drift was module specifiers only.

Known limitation (declaration honesty): the published d.ts re-exports through
`@vois/weila-sdk-runtime/...` specifiers, which are absent from the release
tarball, so external tarball consumers resolve those re-exports as `any` —
the same class of issue the alias-removal wave fixed for in-repo consumers.
In-repo consumers resolve everything through workspace source. Fixing the
tarball means either publishing the runtime or bundling declarations; decide
when an external consumer actually exists.

### packages/tui — the first real Node consumer

A terminal-UI client in `packages/tui` consuming `@vois/weila-sdk-node`.
It pins the node face's exported shape and exercises the honest types and
bundle size in real use. The CLI is the command surface; the TUI is the
living surface.

Compatibility prototype verdict (measured, scratch probe): `@opentui/core` +
`@opentui/solid` at 0.9.17 with `solid-js` 1.9.x run on plain Node >= 26.4.0
through `node:ffi` (`--experimental-ffi`); no Bun requirement (the `bun:ffi`
path is guarded). Two traps: `--conditions=browser` is load-bearing (without
it solid-js resolves its server runtime and the UI wedges after one frame,
silently), and non-TTY stdout wedges — the entry must refuse without a TTY.
Headless rendering exists for tests (`testRender` with `captureCharFrame`).
Repo mise pins Node 24, so the TUI carries its own Node 26.4 pin (package
mise file + a dedicated CI gate job) instead of moving the whole workspace.

### Website e2e in CI

`apps/website/tests/*.e2e.ts` (PR #88) run locally only. Agent steps resolve
their model through the local magpie gateway, so CI cannot call them as-is.
Wiring options, cheapest first:

1. Deterministic-only CI pass: run the suite with a model-less config or
   `--tag` filter — the theme and example tests need no model. Still needs
   the stage backend reachable from CI plus `WEILA_QA_*` as secrets.
2. Committed replay cache: check in `.e2e/cache/` (opt-in per docs) and run
   CI with `--strict-cache`; re-record on goal rewording.
3. API-key route: point `agents.default` at a Vercel AI Gateway / OpenRouter
   key stored as a CI secret; the config already reads
   `MAGPIE_GATEWAY_URL`/`MAGPIE_GATEWAY_KEY` overrides.

Trigger: the first CI-tier regression the behavior tests cannot catch (a
wiring break between the pre-paint script, the theme module and the DOM),
or the first time a manual e2e run would have caught a merged bug.

## Worktree notes

- Scratch files are gone; the prototype became `tests/headless/core-init.smoke.spec.ts`.
- T3 worktrees do not receive `tests/integration/.env.integration` (only Claude Code
  worktrees honor `.worktreeinclude`). Copy it from the main checkout or run
  `pnpm env:setup`.
- PR1-PR7 are committed on this branch as seven commits mapping the plan
  sections; the follow-ups (the alias removal, the tsrs declarations emit, the
  audio inversion) are committed after them.
