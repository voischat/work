# Testing strategy

The repository has three test tiers. A test file belongs to exactly one, and its
name says which.

| Tier       | Suffix (core, ui)      | Suffix (website)       | Question it answers                                               |
| ---------- | ---------------------- | ---------------------- | ----------------------------------------------------------------- |
| Behavior   | `*.behavior.spec.ts`   | `*.behavior.test.ts`   | Does one public interface produce the promised observable result? |
| Functional | `*.functional.spec.ts` | `*.functional.test.ts` | Does a complete flow work through the real composition?           |
| Property   | `*.property.spec.ts`   | `*.property.test.ts`   | Does the rule hold for every input, not just the examples?        |

`scripts/lint-tests.ts` enforces the suffixes for product tests under
`packages/core/src`, `packages/ui/src` and `apps/website/src`. Tooling tests
(`packages/core/scripts`, `packages/core/tools`, `scripts`, `packages/core/tests`)
keep their own layout because they exercise a tool, not product code.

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
- `packages/core/tests/integration/*.spec.ts` runs a real account against the
  real backend and skips when `tests/integration/.env.integration` is absent.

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

`pnpm -C packages/core run mutation` runs Stryker over four small, fully tested
modules (`ring-buffer`, `compositor-array`, `pb-utils`, `pb-msg-header`) and
reports whether the tests fail when the code changes. The current baseline is
93.33 percent with zero uncovered mutants; `break` is 90, so a regression in
test sensitivity fails the gate. The surviving mutants are equivalent guards or
unreachable boundaries. Add a test before adding a branch to those modules. The
`mutation` job in `gates.yml` runs this in CI.

## Rules

- Never mock a project module (`vi.mock`). Replace it at a real interface.
- Derive expected values from the requirement, not from the code under test.
- Pair every "never happens" assertion with a case where it does happen.
- Assert the error type or discriminant callers branch on, not a message string.
- Delete a test that cannot fail when the behavior breaks. Delete a test that
  fails only when internals change. Rewrite everything else into one of the
  three tiers.

## Conversion record

The unit tier was retired on 2026-12-03. Module tests that drove a public
interface were renamed to the behavior tier. The export-inventory tests
(`covers every builder ...`) were deleted: the golden wire frames and the
command-routing tests already assert the observable contract. The two
project-module mocks were replaced: `emoji` reads the dictionary from
`shared/emoji.ts` instead of mocking `shared/states.ts`, and `errorToast` uses
the real toast object as its boundary. The DB history benchmark left the suite.

Property coverage was added for the FSM replay model, audio and PTT packing,
table filtering and paging, selection, URL building, VIP gating, response
picking, retry policy, auth refresh, Chrome 70 polyfills, thumbnail URLs, and
emoji escaping. The Chrome 70 property test found a real bug: `toSpliced`
dropped its items when `deleteCount` was explicitly `undefined`; the polyfill
now inserts them.

A second pass removed tests the property files already subsumed: the pure
function cases in `chrome70.behavior.test.ts` (the property file compares every
one against the native), and the duplicate `formatFen`, expiry, status and list
URL cases in `simcard.behavior.test.ts`. Whole-output contracts are snapshots
now: the paging strip, the export rows and sheet cells (cell constructors are
serialized by name), the full result-code copy table, and the protobuf golden
frames.
