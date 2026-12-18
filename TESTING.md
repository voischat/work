# Testing strategy

The repository has three test tiers. A test file belongs to exactly one, and its
name says which.

| Tier       | Suffix (core, ui)      | Suffix (website)       | Question it answers                                               |
| ---------- | ---------------------- | ---------------------- | ----------------------------------------------------------------- |
| Behavior   | `*.behavior.spec.ts`   | `*.behavior.test.ts`   | Does one public interface produce the promised observable result? |
| Functional | `*.functional.spec.ts` | `*.functional.test.ts` | Does a complete flow work through the real composition?           |
| Property   | `*.property.spec.ts`   | `*.property.test.ts`   | Does the rule hold for every input, not just the examples?        |

`scripts/lint-tests.ts` enforces these suffixes for product tests under
`packages/core/src`, `packages/core-runtime/src`, `packages/ui/src`,
`packages/polyfill/src` and `apps/website/src`. Tooling tests
(`packages/core/scripts`, `packages/oxlint-config`, `scripts`, `packages/core/tests`)
keep their own layout because they exercise a tool, not product code.

## WPT conformance runner

`packages/polyfill/scripts/verify/audioworklet-wpt/` vendors the official WPT
audioworklet tests (messageport, construction, registerprocessor-on-globalthis,
throw-onmessage) with the 2021-era testharness, and drives them in headless
chromium 83 with the polyfill force-installed through a CDP preload. It is a
local tier, not in CI: run
`node packages/polyfill/scripts/verify/audioworklet-wpt/run.mjs` (chromium 83
default path `~/.vois/tools/chrome-sweep/browsers/83/chrome-mac/Chromium.app/Contents/MacOS/Chromium`,
override with `--chrome` or `CHROME_83`); 23/23 assertions across the 5 files
is the gate. Run it alone: the runner binds a fixed CDP port (19971), so two
runner instances collide, and the handoff lane saw runner-level flake when
other suites ran on the same checkout. `debug.mjs` is the single-page probe.

## Visual tests

`apps/website/testing/*.visual.behavior.test.ts` run in the Vitest browser
project (chromium, `pnpm -C apps/website exec vitest run --project browser`)
and pin rendered pixels of the theme-critical primitives in light and dark
against committed baselines under `testing/__screenshots__/`. Baselines are
per OS — the filename carries the platform; the suite skips platforms whose
baselines were never committed. After an intentional visual change, run
`vitest run --project browser -u` and commit the regenerated files together
with the change; failure artifacts land in `.vitest/attachments/` (ignored).
These are product tests of observable paint, kept in the behavior tier.

`packages/ui` runs the same tier for its own components:
`testing/visual.behavior.spec.ts` renders the message bubbles, message list,
session list, composer and PTT button through real stylesheets (UnoCSS +
tokens + floating-vue) in a headless Chromium browser project and pins pixel
baselines per OS under `testing/__screenshots__/`. `pnpm -C packages/ui run
test` covers the jsdom tier (`--project dom`); the visual tier runs with
`pnpm -C packages/ui run test:visual`. Regenerate baselines with
`VISUAL_BASELINES_FORCE=1 pnpm -C packages/ui run test:visual -u` and commit
the regenerated files together with the change. The suite skips platforms
whose baselines were never committed.

## End-to-end tests

`apps/website/tests/*.e2e.ts` run with the e2e runner (`pnpm -C apps/website
run test:e2e`): the runner boots the https dev server on port 5199 itself
(stage profile), and agent steps go through the model in `e2e.config.ts`.
They assert what a user observes in a real browser — sign-in, the theme
toggle semantics — and sit outside `lint-tests.ts` classification. Read
`apps/website/.agents/skills/e2e/SKILL.md` before writing or running one.
`e2e.config.ts` and `tests/*.e2e.ts` are registered in the root
`.knip-suppressions.json` because knip has no plugin for this runner yet;
add a suppression entry when you add a test file.

## Behavior tests

Drive a public interface with a concrete input and assert what its users can
observe: return values, thrown errors, emitted events, rendered DOM, persisted
rows, or bytes at a system boundary. Fakes are allowed at external boundaries
(IndexedDB, WebSocket, Web Audio, HTTP, clocks); they are not allowed for
project modules.

A behavior test must fail when the behavior breaks and keep passing when the
internals change with every observable result unchanged. Assertions on
`toHaveBeenCalled` count as behavior only when the call is itself the boundary
effect, such as a frame written to the socket. An internal collaborator call is
not.

## Functional tests

Exercise a complete flow through several real modules, faking only external
systems. The Playwright suites are the functional tier:

- `packages/core/tests/dist-smoke.spec.ts` runs on every gate against the built
  bundle.
- `packages/core/tests/integration/*.spec.ts` and
  `packages/core-node/tests/headless/integration/*.spec.ts` run the SAME scenario
  registry (`packages/core/tests/integration/scenarios/`) against the real
  backend through two environment-aware runners: the Chromium runner drives the
  built bundle in a page, the headless runner composes the runtime in plain Node
  through `@vois/weila-sdk-node` (native WebSocket and fetch, fake-indexeddb,
  core's real audio concretion injected for the audio scenarios, NoAudio
  elsewhere) with the peer account in a `worker_thread`. Each scenario declares
  its capability requirements (`crossAccount`, `realMic`, `audioSystem`); runners
  skip scenarios their environment cannot satisfy and print the reason. Both
  tiers skip when `packages/core/tests/integration/.env.integration` is absent.

A Vitest file may be functional when it composes real modules across a boundary,
for example the gateway, dispatcher and session module handling one encoded
server frame.

## Property tests

State a general rule and check it over generated inputs (fast-check in
`packages/core`) or an exhaustively enumerated finite domain. The rule must come
from the requirement, never from re-running the implementation. A bug fix that
can be stated as a general rule gets a property test; a one-off protocol
handshake can stay a behavior regression test.

`packages/core/docs/invariants.md` records what is proven, tested or refuted.

## Mutation testing

`pnpm -C packages/core run mutation` runs Stryker over the modules listed in
`packages/core/stryker.config.mts` and fails below the configured break
threshold. Add a test before adding a branch to those modules. The `mutation`
job in `gates.yml` runs this in CI.

## Rules

- Never mock a project module (`vi.mock`). Replace it at a real interface.
- Derive expected values from the requirement, not from the code under test.
- Pair every "never happens" assertion with a case where it does happen.
- Assert the error type or discriminant callers branch on, not a message string.
- Delete a test that cannot fail when the behavior breaks. Delete a test that
  fails only when internals change. Rewrite everything else into one of the
  three tiers.

## Conversion record

The unit tier was retired on 2026-12-03; product tests use one of the three
tiers above.
