# Formal models

TLA-ts (`tla` npm package, a TypeScript port of TLC) model-checks formal
models that live beside their subjects:
`packages/core-runtime/src/main/formal/*.tla.ts` and
`packages/core/src/audio/*.tla.ts`. A model is a
`[name].tla.ts` file: top-level `let` bindings are state,
exported functions are actions, parameterless exported boolean functions are
invariants that must hold in every reachable state. Run one locally:

```shell
pnpm -C packages/core-runtime exec tla src/main/formal/pb-dispatcher.tla.ts -checkDeadlock -noGenerateSpecTE
```

A nonzero exit fails the run; a report that the checker skipped an export
(the line contains `calls no`) is also a failure, because the states behind a
skipped action were never visited.

## pb-dispatcher

`pb-dispatcher.tla.ts` models `src/main/pb-dispatcher.ts` (PR #107) together
with the sequence allocator in `src/proto/pb-msg-header.ts`. `requests[]`
stands in for `waitingRspMap`, `round` stands in for the identity of one
waiting entry (TLA-ts compares objects by value, so the identity has to be an
explicit never-reused field), `timers[]` holds one record per armed
`setTimeout`, and `deadlinePasses` / `timeoutCallbackRuns` split the timer
into fire and callback steps. The seq allocator's wrap is shrunk from 32767
to 3.

`pb-dispatcher.seq-reuse.tla.ts` is the same model one request longer: the
fourth send takes seq 1 a second time while round 1 may still be waiting.
This is the bound where the seq-reuse hazard lives.

## Results

| Model                     | States generated | Distinct | Exit | Note                                 |
| ------------------------- | ---------------- | -------- | ---- | ------------------------------------ |
| `pb-dispatcher.tla.ts`    | 16,506           | 5,032    | 0    | ~7 s per full search                 |
| `pb-dispatcher.seq-reuse` | 349,049          | 90,410   | 0    | 1 min 28 s, one-off audit            |
| `main-fsm.tla.ts`         | 70               | 33       | 0    | with `-checkDeadlock`                |
| `audio-player.tla.ts`     | 22,253           | 21,480   | 0    | without `-checkDeadlock` (see below) |

Invariants (both models): `atMostOneSettlementPerRound`,
`settledRoundsNeverServeAgain`, `timeoutNeedsOwnDeadline`,
`mapIsKeyedBySeq` (widened only), `noLostRequest` (both), and
`noRequestDisplaced` (widened only, as a constraint — see below). All six
conform.

## Fidelity caveats

1. **`noRequestDisplaced` is an assumption, not a property.** It is a
   `@constraint` in the widened model: the real allocator's lap of 32767
   outlives any request (a pending request would have to survive more than a
   thousand sends per second for the whole 30 s window). The dispatcher does
   not satisfy it by itself — `Map.set` never settles the entry it replaces.
   Demoted to a plain invariant the run fails at 31 states; the constraint
   excludes those runs, which is what the real wrap does.
2. **`mapIsKeyedBySeq`'s mutation kill lands at the constraint boundary.** The
   checker evaluates invariants before applying the constraint, so the
   duplicate-entry mutant is caught in a state the constrained behaviour
   excludes. Inside the constrained behaviour that invariant cannot fail from
   that mutation.
3. **Actions are atomic.** "Delete before settle" is indistinguishable from
   the reverse order, although the real ordering guards against a `resolve`
   callback that re-enters the dispatcher.
4. **A sending failure is not modelled.** If the transport threw, the real
   dispatcher would reject the caller's promise but leave the entry and its
   timer behind — a request settled and still waiting. Whether
   `sendNetworkEvent` can throw today: no known path. Recorded as an open
   question; a future transport change should either keep that true or wrap
   the send and settle the entry on failure.

Two further limits: stale timer callbacks are over-approximated (Node 26
rarely runs a callback after `clearTimeout`, the model allows it in every
case), and the base model never reuses a seq (three sends on seqs 1–3, so the
identity check is exercised only in the widened model).

## main-fsm (network events against the login lifecycle)

`main-fsm.tla.ts` models `src/fsm/machines.ts` and the login host in
`src/main/main-fsm-host.ts`: the login lifecycle phases with the network
events, the two `after` timers (connecting 10 s, loginTry 2 s — cancelled on
state exit, so the model guards them by phase), the loginServer result that
is only delivered while `logining` is the current state, and the
`WL_PromiseCallback` invocation counter that resets with each new
`weila_login` session. Bounds: three login sessions are reachable (the initial one, one silent
re-login recovery, and one fresh `weila_login` after a give-up), with two
attempts per login, and silent re-logins after drops reset the attempt
budget — mirroring `machines.ts`.
Silent re-login failure is silent by decision (recorded below). Model
fidelity gap, recorded: `logout` does not clear `loginParamLive` or
`appCallbackDead` (code nulls `loginParam`).

The audio model has two fidelity gaps of its own, recorded in its section
below: every modelled response is successful, and `OPEN_RSP` bumps the
settle epoch though the code's OPEN handler guards by state instead.

- Invariant `callbackInvokedAtMostOnce`: the callback of one session is
  invoked at most once. **Violated by the shipped code** — a successful login
  left `context.loginParam` in place, so a later disconnect plus a failed
  retry rejected the already-resolved callback (inventory area-05-09).
- The first fix (clearing `loginParam` on the success transition) broke
  silent re-login: after a network drop in `ready` the machine re-enters
  `loginProcedure` without passing through `inited`, and the stored
  credentials in `loginParam` are what let that re-authentication run. An
  invariant, `reconnectNeverRunsWithoutCredentials`
  (`!(phase === 'connecting' && !loginParamLive)`), fails in five steps on
  that fix. The shipped fix keeps the credentials and instead swaps the
  callback for a dead one on the success transition
  (`FSM_LOGIN_PROCEDURE_SUCC_EVT` assigns `loginParam` with a no-op
  callback), so silent re-logins still authenticate while the app-facing
  callback settles exactly once. `reconnectNeverRunsWithoutCredentials`
  ships as an invariant. The behavior test
  `re-logs-in silently after a network drop and never invokes the settled
  callback again` pins both the recovery and the single invocation. With the
  fix the model passes: 152 generated / 70 distinct states.
- Invariant `silentReloginNeverStuckWithBudget`: a connecting phase with
  live credentials, a dead callback and an exhausted budget never persists —
  it would mean a silent re-login entered with no attempt budget left.
- Recorded decision: a failed silent re-login is silent. It reaches `inited`
  with no rejection and no external event; the only outward trace is
  `setLoginReady(false)` and in-flight requests rejecting with "core
  inited". Main rejected the app callback here (the double-invocation
  defect). Revisit if the application should be told about a dropped
  session.
- Mutation table (base `0166a974…`, run 70 / 33):

| Mutant                                                    | Invariant violated                     | At                         |
| --------------------------------------------------------- | -------------------------------------- | -------------------------- |
| dead-callback swap removed (callback reused)              | `callbackInvokedAtMostOnce`            | 36 generated / 22 distinct |
| success transition clears `loginParam` (the reverted fix) | `reconnectNeverRunsWithoutCredentials` | 16 generated / 11 distinct |
| retryCount reset moved to `connectingInterrupts`          | `silentReloginNeverStuckWithBudget`    | 34 distinct                |
| retryCount reset removed                                  | `silentReloginNeverStuckWithBudget`    | 34 distinct                |

## audio-player (host calls against worklet responses)

`packages/core/src/audio/audio-player.tla.ts` models the `WLAudio` player
state machine (`src/audio/audio-manager.ts`): the ten host-visible states,
the six request/response operations with the
`playRequestTimeoutState` restoration table, a late worklet response
arriving after its request timed out, and a settle-epoch counter that the
timeout restore reads. Bounds: five request rounds. Run it WITHOUT
`-checkDeadlock`: the round budget reaches a benign terminal state that the
checker reports as a deadlock. A complete five-round search is
22,253 generated / 21,480 distinct states, no error, single worker.

- Invariant `atMostOneSettlementPerRequest`: a request is settled once, by
  its response or by its timeout. **Violated by the shipped code** — the
  worklet response handlers assigned `playState` unconditionally, so a
  response arriving after the timeout had already restored the settled state
  still overwrote it. Fixed by gating the response state mutation on the
  pending request existing; the behavior test
  `ignores a player response that arrives after its request timed out` pins
  it.
- Invariant `timeoutRestoresTheSettledState` (scoped to start, pause and
  resume, whose timeout state equals the pre-request settled state by
  construction; stop and close intentionally land elsewhere): holds. It
  cannot see the settle-epoch gate — removing the epoch condition is
  detected by `staleResumeTimeoutNeverYieldsPaused` below, whose mutant
  fails with a shortest trace of 11 states (25,710 generated at five
  rounds). What the epoch gate fixes in real code: a superseded timeout
  (stop settled while pause was still pending) used to flip a stopped
  player to paused; the behavior test
  `does not restore a superseded pause timeout after the player stopped`
  pins it.
- Known residuals, recorded as follow-ups: the response gate is keyed on
  `(playerType, event)`, so a late response arriving while a NEW request of
  the same kind is pending still matches (the protocol carries no request
  id); and a stale pause RESPONSE landing after a stop completed turns a
  stopped player paused — the stop does not retire the pause entry, and the
  pause rsp's own pending entry lets the gate pass. Reproduced on the real
  class at four requests. Follow-up fix: a settle retires every other
  pending entry of the same player type (their timers still reject their
  callers; the epoch gate blocks their state restores). The sketch costs one
  thing: a swept request's caller is rejected at its own 5-second timeout
  instead of resolving its promise. Related order-dependence: two timeouts
  issued at the same epoch (pause + stop, neither answered) resolve
  order-dependently — whichever timer fires first restores its state, and
  the caller of the other is rejected with its request dropped.
- Mutation table (base at graduation):

| Mutant                                          | Invariant violated                    | At                                                        |
| ----------------------------------------------- | ------------------------------------- | --------------------------------------------------------- |
| response handlers lose the armed gate           | `atMostOneSettlementPerRequest`       | 13 distinct                                               |
| start timeout restores `started`, not `stopped` | `timeoutRestoresTheSettledState`      | 29 distinct                                               |
| timeout restore loses the settle-epoch gate     | `staleResumeTimeoutNeverYieldsPaused` | shortest trace 11 states; 25,710 generated at five rounds |

## Mutation table

Every invariant must be shown able to fail before a model graduates. Each row
is one deliberate break of the model; the checker must report the named
invariant.

Base model (`103e0dd3…`):

| Mutant                                  | Invariant violated             | At           |
| --------------------------------------- | ------------------------------ | ------------ |
| `rejectAll` keeps the map it settled    | `settledRoundsNeverServeAgain` | 7 generated  |
| `rsp` settles without deleting          | `settledRoundsNeverServeAgain` | 6 generated  |
| callback ignores the `fired` flag       | `timeoutNeedsOwnDeadline`      | 6 generated  |
| timeout callback deletes, never settles | `noLostRequest`                | 18 generated |

Widened model (`64e2a5b1…`):

| Mutant                                  | Invariant violated             | At              |
| --------------------------------------- | ------------------------------ | --------------- |
| identity check dropped                  | `atMostOneSettlementPerRound`  | 1,376 generated |
| `rsp` settles without deleting          | `settledRoundsNeverServeAgain` | 6 generated     |
| callback ignores the `fired` flag       | `timeoutNeedsOwnDeadline`      | 6 generated     |
| `send` keeps a displaced same-seq entry | `mapIsKeyedBySeq`              | 31 generated    |
| timeout callback deletes, never settles | `noLostRequest`                | 18 generated    |
| `rejectAll` clears without settling     | `noLostRequest`                | 8 generated     |

A single mutant can violate several invariants; the table records the one the
checker reports first.

## Budget and rollout

Formal checking runs on demand, not in CI, so the state budget is a
convenience bound rather than a hard rule. Keep routine models fast to
re-run (the dispatcher at ~5,000 distinct states, main-fsm at 70); treat
larger searches as on-demand audits that still complete on one worker — the
seq-reuse audit at 90,410 distinct (1 min 28 s), the audio model at 21,480
distinct (1 min 22 s). The build tsconfigs exclude `src/**/*.tla.ts`, so
model declarations stay out of the shipped tarball (a `.tla.d.ts` precedent
from the dispatcher model remains on main and is harmless).

Models earn their place only where more than one independent event source
interleaves: timers against responses here. Pure functions and single-actor
state machines are covered by property tests and the FSM model check in
vitest. The first two candidates are delivered above (login lifecycle
against network events, player states against worklet responses). Remaining
candidates: the PTT FSM against payload scheduling, and widened one-off
audits of the dispatcher at larger bounds.
