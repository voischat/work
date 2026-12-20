# Core bug to property-test map

Scope: `packages/core` only. Every fix commit in this repository's history whose subject starts with `fix(...)`, `Fix` or `hotfix`, that touched core sources, deduplicated to one row per distinct change.

## Method

- Enumerated history with `git log --all --no-merges --full-history --name-only`.
- Selected subjects matching `^(fix|hotfix)\b` case-insensitively. 1660 commits, 330 fix-subject commits.
- Kept a commit as a core fix when it touched `packages/core/` or the old root `src/` layout. 67 commits qualify.
- Deduplicated by subject plus `git patch-id --stable`. 53 unique subjects remain. 52 are distinct core changes; one is release-only (`REL-01`).
- Read every diff. Invariants below cite only behavior visible in the diff. Where the subject and diff disagree, the note says so.
- Searched today's specs in `src/**/*.spec.ts` (including the `*.property.spec.ts` files) and `tests/` for each invariant. Coverage reflects the worktree at the end of this pass.

Dedup evidence: all duplicate groups produce identical patch ids except `14415faa9`, which carries the same `pb-textmsg-parser.ts` change as `c9be6df48` but was rebased onto a different `db.ts`; it is one distinct change with three SHAs.

### Two layouts and today's filenames

The old layout has core at the repository root `src/`. Only one fix commit touches it, `1ad681d94` (`fix: update deps`), and its two core hunks only add a trailing newline, so no historical invariant is lost by mapping old paths to `packages/core/src/`. The current branch also renamed the modules, so commit paths differ from today's paths:

| Commit-time path                          | Today                                                              |
| ----------------------------------------- | ------------------------------------------------------------------ |
| `src/main/weila_core.ts`                  | `src/main/core.ts`                                                 |
| `src/main/weila_session_module.ts`        | `src/main/session.ts`                                              |
| `src/main/weila_pttFsm.ts`                | `src/main/ptt-fsm.ts`                                              |
| `src/fsm/weila_fsmScript.ts`              | `src/fsm/machines.ts`                                              |
| `src/main/weila_group_module.ts`          | `src/main/group.ts`                                                |
| `src/main/weila_friend_module.ts`         | `src/main/friend.ts`                                               |
| `src/main/weila_login_module.ts`          | `src/main/login.ts`                                                |
| `src/main/weila_main_fsm_host.ts`         | `src/main/main-fsm-host.ts`                                        |
| `src/main/weila_network.worker.ts`        | `src/main/network.ts` (the old worker file was removed 2026-12-20) |
| `src/main/weila_ali_oss.ts`               | `src/main/ali-oss.ts`                                              |
| `src/main/weila_audio.ts`                 | `src/audio/audio-manager.ts`                                       |
| `src/main/weila_ring_player.ts`           | `src/audio/ring-player.ts`                                         |
| `src/main/weila_utils.ts`                 | `src/main/utils.ts`                                                |
| `src/main/weila_audio_init_controller.ts` | `src/main/audio-init-controller.ts`                                |
| `src/main/weila_audio_runtime.ts`         | removed by `fbd83964e`                                             |
| `src/database/weila_db.ts`                | `src/database/db.ts`                                               |
| `src/database/weila_db_data.ts`           | `src/database/db-data.ts`                                          |
| `src/proto/weilapb_textmsg_parser.ts`     | `src/proto/pb-textmsg-parser.ts`                                   |
| `src/proto/weilapb_service_msg_parser.ts` | `src/proto/pb-service-msg-parser.ts`                               |

### Strategy legend

- `exhaustive`: enumerate a finite domain. FSM states times events, schema version pairs, request families, refusal branches, enum values.
- `fast-check`: generate over a large domain. Frame byte sequences, query-parameter permutations, integer frame counts, URL strings.
- `regression`: one scripted scenario. Used where the causal property is a single protocol handshake or a browser-only path, so a generator adds cost without new cases.
- `n/a`: no executable invariant.

### Coverage legend

- `COVERED`: a current spec asserts the invariant. Integration specs are env-gated.
- `PARTIAL`: a spec asserts part of the invariant, or the primary test is missing while a related path is tested.
- `NONE`: no current spec asserts it.
- `n/a`: lint, build, script or docs change.

## Summary

| ID      | Area                      | Commit(s)                                          | Invariant                                                                                                                                                                                       | Strategy   | Coverage |
| ------- | ------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------- |
| FSM-01  | main and PTT FSM          | `afcfde66b`, `753156f7b`                           | From every reachable main state except `exception`, `FSM_LOGOUT_EVT` returns to `inited`, and every PTT transition into a stopping state stops or closes the active player instead of throwing. | exhaustive | PARTIAL  |
| FSM-02  | login FSM actions         | `f770678e1`                                        | Every login retry action accepts xstate v5's single params object, so a failed attempt still transitions instead of leaving the actor in `error`.                                               | exhaustive | COVERED  |
| FSM-03  | PTT play type             | `986261b2a`                                        | Entering `realtimePlaying`, `historyPlaying` or `singlePlaying` always sets `activePlayerType`, so every stop action reads a defined player type.                                               | exhaustive | COVERED  |
| DB-01   | schema guard              | `54505628d`                                        | A database opens when `floor(native / 10) <= declared` and is refused when `floor(native / 10) > declared`.                                                                                     | exhaustive | COVERED  |
| DB-02   | Dexie 4 port              | `e4591345c`                                        | `delSessions` resolves only after its transaction commits, and a newer installed schema is refused with `VersionError` without writing.                                                         | exhaustive | COVERED  |
| DB-03   | downgrade guard           | `c8f0b47bf`                                        | `init` rejects with `VersionError` before Dexie opens and leaves the newer database unchanged; `getInstance` rethrows that error.                                                               | exhaustive | COVERED  |
| DB-04   | version probe             | `a97f807e4`                                        | The probe reads `$meta` when present, else `floor(native / 10)`, so a native version patched past the declared logical version opens and keeps its rows.                                        | exhaustive | COVERED  |
| DB-05   | per-user database         | `662d600a7`, `9e012b73b`                           | Opening for a different user closes the previous instance so no cached row leaks, and the msgId range query returns exactly the newest messages strictly below the cursor.                      | fast-check | COVERED  |
| DB-06   | service messages          | `7c79a5902`, `899de52e1`, `8502065b3`, `148830745` | Every stored SERVICE message with a known payload becomes its concrete `msgType` with `fileInfo` or `location`, has no `serviceData`, and repair is idempotent.                                 | fast-check | COVERED  |
| DB-07   | extend parser             | `c9be6df48`, `840359908`, `14415faa9`              | Parsing an extend payload yields the same map for every permutation of its query parameters, and one undecodable message never drops its siblings.                                              | fast-check | COVERED  |
| MSG-01  | session member count      | `aac9e638f`, `1401e190d`                           | After `updateSessionProfile`, `extra.memberCount` equals the profile value and every unrelated `extra` key survives.                                                                            | fast-check | COVERED  |
| MSG-02  | resolver member count     | `7af981829`                                        | A resolver-supplied `memberCount` or `extra` is merged into `session.extra` beside existing keys, never replacing them.                                                                         | fast-check | PARTIAL  |
| MSG-03  | unread badge              | `8e10dbf3c`                                        | `unreadCount` equals the number of incoming messages after `readMsgId`; marking read sets it to `0`; outgoing messages never increment it.                                                      | fast-check | COVERED  |
| MSG-04  | PTT unread                | `72a431e79`                                        | A PTT burst delivered as duplicate fragments produces exactly one audio item and one unread increment.                                                                                          | fast-check | NONE     |
| MSG-05  | voice dedupe              | `82867af4c`                                        | A realtime PTT fragment and the later AUDIO message with the same `msgId` produce one received-message notification.                                                                            | fast-check | NONE     |
| MSG-06  | profile persistence       | `536e478b6`                                        | Refreshing a session from a raw that omits display fields keeps the previously resolved `sessionName` and `sessionAvatar` in `extra`.                                                           | fast-check | COVERED  |
| MSG-07  | display profiles          | `418f84985`                                        | A session whose group, user or service cache row is missing but whose `extra` has a name or avatar stays activated with those display fields.                                                   | fast-check | PARTIAL  |
| MSG-08  | session types             | `e3a6d4819`                                        | The three `is*SessionType` helpers classify every persisted `WL.Common.SessionType`, and consumers use them instead of single-value equality.                                                   | exhaustive | COVERED  |
| MSG-09  | history refresh           | `351a8ce9e`                                        | `updateSessionProfile` with a deep-equal `extra` reports no change and emits nothing.                                                                                                           | fast-check | PARTIAL  |
| MSG-10  | withdraw                  | `90388d394`                                        | A withdraw control message never reaches callers: the target is marked withdrawn, the control row is deleted, and a repeat pass changes nothing.                                                | fast-check | PARTIAL  |
| MSG-11  | session refresh API       | `284406e83`                                        | Every published session passes through the resolver, and `weila_refreshSessionList` emits a session-updated event without a server push.                                                        | fast-check | NONE     |
| MSG-12  | group null safety         | `77f8f05b1`                                        | A missing `groupMessage` container or `groupAttribute` yields a null payload or a logged failure, never a throw, and a missing group cache does not block `requestTalk`.                        | exhaustive | PARTIAL  |
| MSG-13  | group cache               | `d38e69fbe`                                        | `canTalk` for a group session with no cached group fetches it and returns `speechEnable`, or `false` if the fetch fails.                                                                        | fast-check | NONE     |
| MSG-14  | sender number             | `db42a53c9`                                        | `weila_getUserInfo` never replaces a resolved `weilaNum` with `String(userId)`, and a resolver value wins.                                                                                      | fast-check | NONE     |
| NET-01  | send queue                | `6899d2e00`                                        | A frame queued while the socket is connecting or reconnecting is sent on open in FIFO order, and an explicit disconnect drops the queue.                                                        | fast-check | COVERED  |
| NET-02  | login routing             | `0d2cf70df`                                        | Every login command the SDK awaits has a route that invokes the response callback with the matching payload; unrouted commands stay silent.                                                     | exhaustive | COVERED  |
| GRP-01  | friend and group          | `42768fc44`, `6f99f691e`                           | The friend cursor is within one second of the local clock, and `changeMemberType` applies the new type only after the server returns true.                                                      | fast-check | COVERED  |
| GRP-02  | group notifications       | `36cc9d2d1`, `ab26cf0ab`                           | For every group notification handler, a rejected DB or network promise is logged and produces zero unhandled rejections.                                                                        | exhaustive | COVERED  |
| GRP-03  | batch sends               | `06e908543`                                        | `deleteFriends` and `inviteFriends` await every request they build, and one rejected send rejects the batch.                                                                                    | fast-check | NONE     |
| OSS-01  | upload queue              | `3e6827ec8`                                        | When OSS init rejects, every queued upload promise rejects with that reason and `isUploading` returns to false.                                                                                 | fast-check | NONE     |
| AUD-01  | audio responses           | `3809693dc`, `75c585e4e`                           | Concurrent players never consume each other's responses, a timed-out request drops its pending entry, and reopening reinitializes the decoder or encoder.                                       | fast-check | PARTIAL  |
| AUD-02  | worklet position          | `e381f874f`                                        | `playedFrames` advances by the frames `pull()` consumed, not by `output.length`, so reported milliseconds match decoded frames.                                                                 | fast-check | NONE     |
| AUD-03  | Opus frames               | `eec185c28`                                        | A long Opus frame's two-byte length is read at that frame's offset, so parsing any short and long sequence returns the frames it was built from.                                                | fast-check | COVERED  |
| AUD-04  | timeout state             | `8ce813a3f`                                        | After any player request times out, `playState` equals the settled state the request started from, so the next operation is accepted.                                                           | exhaustive | COVERED  |
| AUD-05  | refused play              | `28ae6acb3`                                        | Every `weila_playSingle` path that returns false also emits `PTT_PLAY_IND` `PLAYING_END` with source `SINGLE`.                                                                                  | exhaustive | PARTIAL  |
| AUD-06  | recorder open             | `c527854e7`                                        | `openRecorder` settles within ten seconds for every `getUserMedia` outcome, and a stream that resolves after the timeout has its tracks stopped.                                                | fast-check | PARTIAL  |
| AUD-07  | worklet init retry        | `e4d009548`                                        | A failed `audioWorklet.addModule` leaves `isInited` false and discards the partially loaded context, so the next init starts clean.                                                             | exhaustive | NONE     |
| AUD-08  | pause and resume          | `a9f320903`                                        | `pausePlay` is accepted only from `STARTED` and `resumePlay` only from `PAUSED`.                                                                                                                | exhaustive | PARTIAL  |
| AUD-09  | worklet ports             | `fbd83964e`, `e74127545`                           | `openPlayer` resolves only after the player message port is started; without `start()` the open response is never delivered.                                                                    | regression | COVERED  |
| AUD-10  | audio bootstrap           | `39321f5f0`                                        | Concurrent `ensureInitialized` calls share one `weila_audioInit`, a failed init re-arms the gesture listener, and a non-WASM body is rejected.                                                  | fast-check | PARTIAL  |
| AUD-11  | playback init             | `e92a01dc3`                                        | The worklet close path uses the pre-close state, and history playback initializes audio before dispatching items.                                                                               | regression | PARTIAL  |
| AUD-12  | audio heal                | `16b2a76ea`                                        | Every URL-only audio row returned by any history read triggers a prefetch, including rows stored before the feature existed.                                                                    | fast-check | COVERED  |
| AUD-13  | stop promise              | `ba27904d0`                                        | `stopPlayAudio` resolves only once the PTT machine is idle and rejects after five seconds otherwise.                                                                                            | exhaustive | COVERED  |
| AUD-14  | audio URL scheme          | `cfc439c13`                                        | Every audio fetch upgrades `http:` to `https:` and leaves `https:` unchanged.                                                                                                                   | exhaustive | NONE     |
| AUD-15  | audio duration            | `96baabf39`                                        | `duration(frameCount)` is `0` for `frameCount <= 0`, else `max(1, round(frameCount * 0.02))`.                                                                                                   | fast-check | COVERED  |
| BLD-01  | worklet loader            | `578f51955`                                        | The inline worklet loader exports the blob URL string itself, so a consumer that uses the value still registers both processors.                                                                | regression | COVERED  |
| LINT-01 | knip contract             | `d90a0ff50`, `392808cdd`                           | No executable invariant; the change only stops exporting an interface used by its own module.                                                                                                   | n/a        | n/a      |
| LINT-02 | lint and warnings         | `0de0e1542`                                        | No executable invariant; package and tsconfig lint fixes.                                                                                                                                       | n/a        | n/a      |
| SCH-01  | proto script              | `7e01a4aea`                                        | The regeneration script runs end to end twice; enforced by running it, not by a property test.                                                                                                  | n/a        | n/a      |
| BLD-02  | webpack config            | `64e292e1b`                                        | No executable invariant; `globalObject` changes from `this` to `globalThis`.                                                                                                                    | n/a        | n/a      |
| DEP-01  | dependency bump           | `1ad681d94`                                        | No executable invariant; two core hunks only add a trailing newline.                                                                                                                            | n/a        | n/a      |
| WIP-01  | Opus decode               | `6cca44d41`                                        | UNCLEAR. The only core change renames a timeout message.                                                                                                                                        | n/a        | n/a      |
| REL-01  | release config (not core) | `79aac616d`, `54e150a86`                           | Non-core: makes core a peer dependency for the UI preview.                                                                                                                                      | n/a        | n/a      |

Totals: 52 distinct core fixes. 43 are property-shaped (exhaustive or fast-check). After the invariant pass in `invariants.md`, 24 are COVERED, 12 PARTIAL, 10 NONE, 6 n/a.

## Notes per fix

### FSM-01 `afcfde66b`, `753156f7b`

Symptom: logout only worked from `ready`, a failed data prepare parked the machine in the terminal `exception` state, duplicate `weila_init` or `weila_login` calls never settled, and a talk release or stop that raced an in-flight audio open left the PTT machine wedged.

Root cause: `FSM_LOGOUT_EVT` was handled inside `ready` only; `onDataPrepareFail` targeted `exception`; `weila_init` and `weila_login` did not inspect the current snapshot before starting a new promise; PTT `startTalk` did not re-check state after each await and `requestTalk`/`releaseTalk` had no timeout or idle wait.

Diff facts: `FSM_LOGOUT_EVT` moves to the machine root with `assign({ loginParam: null })`; data-prepare failure targets `inited`; `weila_init` resolves when the snapshot is already past `uninit` and rejects in `exception`; `weila_login` rejects unless `inited`; `rejectAll('logout')` and `WeilaDB.close()` run on logout; `rejectAll('core inited')` on init; `startTalk` re-checks `isPlaybackFamilyActive` after player open, after `startPlay`, and after the playback delay; `talkStop` and `talking` reject a `FSM_REQ_TALK_EVT` with `rejectTalkRequest`.

Coverage detail: `src/fsm/machines.behavior.spec.ts` asserts "returns to inited when data prepare fails" and "logs out from the login procedure". `src/main/ptt-fsm.behavior.spec.ts` asserts the release, concurrent-talk and late-open cases. `src/fsm/machine-model.property.spec.ts` proves "can return to inited from every non-exception state". Missing: the idempotent `weila_init`/`weila_login` snapshot guards and `rejectAll` on logout have no direct spec, hence PARTIAL.

### FSM-02 `f770678e1`

Root cause: xstate 5 calls actions with one params object, but `onLoginTryEntry`, `onLoginRetryFail` and `onConnecting` still took `(context, event)`, so `event` was always undefined. Any login failure then crashed on `event.data`, lost the transition, and left the actor in `error` with the UI on "Logging in...".

The fix destructures `{ context, event }` and guards `context.loginParam` before rejecting. `src/fsm/machines.behavior.spec.ts` covers retry pass and retry exhaustion; `src/main/main-fsm-host.behavior.spec.ts` covers "rejects the callback after exhausting login retries".

### FSM-03 `986261b2a`

Root cause: `stopPlay` read the player type from a `latestState` cache keyed by the parent playing state, whose `meta` never carried `playType`. Subscribers update after entry actions, so the read was stale and threw a `TypeError`; the transition was lost and every later PTT event no-oped.

The fix makes `activePlayerType` machine context, assigned on entry to each playing parent, and deletes the cache, `pttPlayType`, and the `meta.playType` blocks. `src/main/ptt-fsm.behavior.spec.ts` covers the three playback-start chains and the stop paths through injected audio and ring fakes.

### DB-01 `54505628d`

Dexie 4 raises the native version by one when it patches a same-version schema extension. Comparing the raw ratio `native / 10` therefore refused a legitimate open. The fix compares `Math.floor(native / 10)` against the declared version. `db.behavior.spec.ts` "allows Dexie to patch a same-version schema extension" pins `native = declared * 10 + 1`.

### DB-02 `e4591345c`

Two changes. `delSessions` now returns its read-write transaction so callers observe commit; the old code returned `true` inside the callback and dropped the transaction promise. `open()` initially detected a newer native version and threw `Dexie.VersionError` after opening, but this is superseded by DB-03, which refuses before Dexie touches the database. `db.behavior.spec.ts` covers the transaction and the downgrade refusal.

### DB-03 `c8f0b47bf`

The earlier guard ran inside `WeilaDB.open()`, so Dexie 4 could silently reopen a newer database at the older declared version before the guard fired. The fix adds `readInstalledSchemaVersion` (opens without a version, reads `$meta.version` or `floor(native / 10)`) and moves the check into `static init`, throwing before constructing a `WeilaDB`. `getInstance` rethrows the stored `initError`. The spec opens a newer database, plants a token, asserts `init` rejects with `VersionError`, asserts `getInstance` throws, then reopens with raw `Dexie` and verifies the token and native version are unchanged.

### DB-04 `a97f807e4`

The probe treated any upward error as "version 0" when a database was being created, ignored that a `blocked` rejection may still deliver a late `success`, and did not floor a patched native version. The fix resolves `0` only when `creating && error.name === 'AbortError'`, marks `settled` and closes a late success handle, and floors `native / 10`. `db.behavior.spec.ts` reopens a patched database and verifies the stored session survives, which exercises the `$meta`-less patched path. The `AbortError` guard and the late-success close are defensive and untested.

### DB-05 `662d600a7`

Opening with a different user id returned the existing instance, so user A's cached messages were readable by user B. `init` now compares `loginUserId` and closes before reopening. Schema version 4 adds `[sessionId+sessionType+created]` and `[sessionId+sessionType+msgId]` indexes; the last-message, older-than, since-audio and by-msg-id queries move from full session scans to those indexes.

Coverage: `src/database/db.property.spec.ts` compares `getMsgDatasWithRange` against a naive filter over generated message ids and asserts user isolation by reopening both users. The `getLastMsgDatas` created-index query is exercised only incidentally, not against a reference filter.

### DB-06 `7c79a5902` (+3)

Server image messages arrive as `MSG_TYPE_SERVICE` with `serviceData` JSON `{"service_type":"image","content":{"url":...}}`. They were stored as service messages and rendered as unknown. The fix adds `pb-service-msg-parser.ts` with an `image` parser that accepts only `http:` or `https:` string URLs, normalizes new messages at convert time, and repairs legacy rows on `init`. `repairLegacyServiceMsgDatas` returns the number repaired and is idempotent on a second pass. Coverage is split between `db.behavior.spec.ts` and `pb-service-msg-parser.behavior.spec.ts`. Note: the current parser also handles video, file, location and qrcode payloads; those are later work, not part of this fix.

### DB-07 `c9be6df48` (+2)

Root cause: the extend parser split on `?` and then used a regex over key/value pairs, assuming fixed field order and non-encoded values. Two defects followed: a file field before `serviceType` dereferenced `fileInfo` before it existed, and a `serviceType` before the file fields lost the URL. The rewrite finds the last `?`, splits on `&` and `=` with `indexOf`, uses `ensureFileInfo` and `ensureLocation` to create targets on demand, decodes percent-encoded values, and parses numbers with `Number.parseFloat(value) || 0`. `db.ts` wraps each message decode in `try/catch` so one bad payload is logged and skipped. `pb-textmsg-parser.behavior.spec.ts` covers serviceType-first, serviceType-last and missing-serviceType; `db.behavior.spec.ts` covers the sibling-survival case.

### MSG-01 `aac9e638f`, `1401e190d`

`updateSessionProfile` now writes `profile.memberCount` into `session.extra` and compares with `isDeepEqual` before marking the session changed. `1401e190d` is the same change on another branch. `session.behavior.spec.ts` covers member count, preserved extra keys, profile-extra merge and override.

### MSG-02 `7af981829`

The resolver path used to drop `memberCount` and `extra`. The fix spreads them into `session.extra` beside existing keys, with `profile.extra` taking precedence.

Discrepancy: the subject says "and expose refresh API", but the diff adds no refresh API. The refresh API arrives in `284406e83` (MSG-11). Treat this row as the merge only.

Coverage: `session.behavior.spec.ts` exercises persistence through `updateSessionProfile`; the core resolver merge in `core.ts` has no direct spec, hence PARTIAL.

### MSG-03 `8e10dbf3c`

The badge was derived from `lastMsgId` and `readMsgId` inconsistently. The fix adds `unreadCount`, sets it to `1` on load when `lastMsgId > readMsgId`, increments it for incoming messages that are not marked read, sets it to `0` on mark-read, and initializes it to `0` for new sessions. The comment "outgoing messages never increment it" is enforced by `isIncoming = msgData.senderId !== getLoginUserInfo().userId`. No spec asserts this today.

### MSG-04 `72a431e79`

Root cause: PTT bursts arrive as multiple fragments and the audio item id was `msgData.combo_id`, which changes between fragments. Each fragment looked like a new item, so the session counted one unread per fragment. The fix keys the item by `sessionId_sessionType_senderId_pttData.seq`, keeps a bounded `recentCompletedAudioMap`, and returns `isNewAudioItem` so `updateSessionByNewMsgData` only increments unread for the first fragment. No spec asserts the unread result.

### MSG-05 `82867af4c`

Realtime PTT fragments are stored and played locally, then the server sends an AUDIO message with the same `msgId`. The fragment path emitted `WL_EXT_NEW_MSG_RECV_IND`, so the UI received the same voice twice. The fix removes that emission from the fragment path; `updateSessionByNewMsgData` still runs. No spec asserts the notification count.

### MSG-06 `536e478b6`

The server session raw does not carry the resolved display name or avatar, so a refresh overwrote them with empty strings. The fix adds `getSessionExtraProfile` and `inheritSessionProfile`: when the incoming session lacks `sessionName` or `sessionAvatar`, the existing session's `extra` values are copied forward. The UI part of the commit fixes sender labels. No spec asserts the inheritance.

### MSG-07 `418f84985`

When the group, user or service row referenced by a session was absent, `fillSessionInfo` marked the session invalid even if `session.extra` carried a resolver name or avatar. `applySessionExtraProfile` now copies `sessionName` and `sessionAvatar` from `extra` and sets the status back to `SESSION_ACTIVATE`; the session start path (`startSession` today) also applies `extra` to an existing row. No spec asserts it.

### MSG-08 `e3a6d4819`

Root cause: session-type checks compared against `WL_IDbSessionType.SESSION_INDIVIDUAL_TYPE` or `SESSION_GROUP_TYPE`, so corp single, corp group and corp temp group failed every branch. The fix defines `isIndividualSessionType`, `isGroupSessionType` and `isServiceSessionType`, replaces every raw equality in DB, session, business, core and OSS modules, and rebases the enum on `WL.Common.SessionType`. No numeric value changes: single 1, group 2, room 4, service 8, corp single 17, corp group 18, corp temp group 19.

Invariant wording note: this is best stated as a partition. A test should assert the three helpers classify every `WL.Common.SessionType` value exactly once, plus that corp single is treated as individual wherever the old code checked `SESSION_INDIVIDUAL_TYPE`. No such test exists.

### MSG-09 `351a8ce9e`

Selecting a session looped because `updateSessionProfile` rebuilt `extra` on every call and treated the new object reference as a change; the UI then reloaded history, which refreshed the session, which rebuilt `extra` again. The core fix adds `isDeepEqual` and only assigns and marks changed when the deep value differs. The UI fix watches `sessionId_sessionType` instead of the session object. Coverage is PARTIAL: `session.behavior.spec.ts` covers the merge, but no test asserts that a deep-equal extra produces no change.

### MSG-10 `90388d394`

Withdraw control messages were filtered out of history without applying them, so withdrawn messages stayed visible; stored controls from earlier versions were never cleaned. The fix marks the target `status = WITHDRAW` and deletes the control row in `applyWithdrawControlMessages`, called before every history read, and applies the same logic to server history before filtering. Sending a withdraw now marks the target locally and does not store or emit the control itself. Adds `weila_withdrawMsg`.

Coverage is PARTIAL: `db.property.spec.ts` "hides withdrawn messages from range queries" asserts that withdraw rows never appear in a range result, but it writes the control rows without `withdrawMsgId` and does not assert that the target was marked, that the control row was deleted, or that a second pass is idempotent.

### MSG-11 `284406e83`

Two changes. `getSessionsFromDb` now calls `resolveSessionProfile` for every session, not only for sessions with an empty name, so resolver values override cached names and avatars. `weila_refreshSessionList` emits `WL_EXT_SESSION_UPDATED_IND` so the UI refetches after a web-side group or member edit that produced no SDK push. No core spec asserts either.

### MSG-12 `77f8f05b1`

Three changes:

1. Group response handling reads `serverMessage.groupMessage?.rspGetGroupVersion` (and the four siblings) instead of a non-optional access, so a response with no `groupMessage` container forwards `undefined`.
2. `getGroupFromServer` returns `undefined` with a log line when the response has no `groupAttribute`.
3. `requestTalk` no longer gates on `canTalk`; `canTalk` itself returns `true` when the group cache is missing:

```ts
if (!groupInfo) {
  wlerr('群信息不存在:', { sessionId, sessionType })
  return true
}
```

The old code returned `false` there. The diff supports the invariant "a missing group cache does not block a talk request", but the `return true` is a deliberate tradeoff rather than a derived truth. Flag it as a behavior decision, not a pure bug fix. Coverage is PARTIAL: `group.behavior.spec.ts` has the generic null-container test; the missing-`groupAttribute` and talk-gate paths are untested.

### MSG-13 `d38e69fbe`

`canTalk` read the group only from IndexedDB. A session started before the group cache filled in could never talk. The fix fetches the group from the server on a miss, denies only when both the cache and the fetch fail, and changes `getGroup` to return `WL_IDbGroup | undefined`. No spec asserts the fetch-on-miss path.

### MSG-14 `db42a53c9`

`weila_getUserInfo` treated a profile as resolved only when `nick` and `avatar` existed, and then wrote `weilaNum: userInfo?.weilaNum || String(userId)`, which hid the real number behind the user id. The fix adds `weilaNum` to `WL_Profile`, treats a non-empty `weilaNum` that differs from `String(userId)` as resolved, and prefers the resolver value over the cached value while never substituting the user id. No spec asserts it.

### NET-01 `6899d2e00`

Root cause: `processSending` shifted the next frame off the queue before checking socket state. A frame that arrived while the socket was `CONNECTING` or reconnecting was removed and never sent, with no error, until the next send rescheduled the queue.

The fix checks the socket before dequeuing, schedules `processSending` on `open`, and clears the queue on an explicit disconnect so old-session frames cannot leak into the next session. Unexpected close keeps the queue for the reconnect. `network.behavior.spec.ts` covers keep-and-flush, FIFO order, and drop-on-disconnect with a fake `WebSocket`.

### NET-02 `0d2cf70df`

Root cause: the login response switch had no `LOGIN_COMMAND_REFRESH_ACCESS_TOKEN` case, so the response callback was never invoked and `refreshToken()` always died on the six-second watchdog. Token refresh had silently failed. The fix adds the route and null-forwards the payload when `loginMessage` is absent. `login.behavior.spec.ts` also asserts the "stay silent" contract for unrouted commands, which is the failure mode that hid this bug.

### GRP-01 `42768fc44`, `6f99f691e`

Two changes. The friend cursor was written as `new Date().getUTCSeconds() / 1000`. `getUTCSeconds()` returns the seconds field (0-59), so the cursor was approximately zero rather than an epoch time; the fix writes `Math.floor(Date.now() / 1000)`.

Discrepancy: the commit body says the cursor came from the server timestamp and a client clock behind the server could skip changes. The diff reads the local clock on both sides of the change, so the invariant that the diff proves is "the cursor is epoch seconds from the local clock", not a server-clock argument.

`changeMemberType` updated the cached member before the server answered and never sent the request. The fix builds `buildChangeGroupMemberInfoReq`, awaits the server boolean, and only then writes the new `memberType`. `friend.behavior.spec.ts` pins the cursor; `group.behavior.spec.ts` pins the send-then-update ordering.

### GRP-02 `36cc9d2d1`, `ab26cf0ab`

The invite, join, answer-join and answer-invite notification handlers started async DB or network work on a discarded promise, so a failure became an unhandled rejection. The fix appends `.catch` with the module logger. `group.behavior.spec.ts` injects a failure per handler, asserts the error is logged, and counts `process.on('unhandledRejection')` events.

### GRP-03 `06e908543`

This commit is titled "all lint error and useless logs", but it also changes batching in `friend.ts`. The old loop awaited the interface's send method inside each iteration. The new loop pushes each returned promise into `sendPromises` and awaits `Promise.all(sendPromises)` after the loop.

The invariant is that every built request is awaited and one rejection rejects the batch. This is property-shaped over builder outcomes and send results. No friend spec asserts the batch behavior, so the coverage is NONE. The rest of the commit is log deletion, unused-parameter renames, and stub `setLoggerEnabled`/`isLoggerEnabled`, which have no executable invariant.

### OSS-01 `3e6827ec8`

Root cause: `processUploadData` chained `.catch` only on the upload promise, not on `init()`. When `getKeysFromServer` failed, `isUploading` stayed true and every queued upload hung forever. The fix builds both OSS clients into locals before assigning them, rejects every queued upload on an init failure, and resets `isUploading` in both the success and synchronous-throw paths. No `ali-oss` spec exists.

### AUD-01 `3809693dc`, `75c585e4e`

Several related defects:

- Pending responses were keyed by event only, so two concurrent players consumed each other's replies. The fix keys by `playerType:event` (and `recorder:event`).
- `OPEN_RSP` overwrote `playState` unconditionally. It now changes state only while `OPENING`.
- Timeouts left the pending entry behind. They now delete the key.
- The worklets dropped the compiled Opus module on close. They keep it and reinitialize the decoder or encoder on reopen, and ignore a wasm load that finishes after close.
- `init` resumes a suspended context and recreates a closed one.
- Missing or non-audio ring resources now fail instead of being cached as a tone.

Coverage: `audio-manager.behavior.spec.ts` covers concurrent players, suspended resume, recorder track stop and the late-stream stop. `audio-init-controller.behavior.spec.ts` covers the state recheck. `ring-player.behavior.spec.ts` covers the failure path. No spec covers a player-open timeout dropping its pending entry, or the worklet decoder or encoder reinit on reopen, so this row is PARTIAL.

### AUD-02 `e381f874f`

Root cause: `playedFrames += output.length` added the channel count (2) per render tick, not the frame count (128), so a one-second message reported about 150 frames (9 ms) and the UI sat at 0:00. The pull branch now accumulates the return value of `pull()`. This is arithmetic over render quanta and channel counts, ideal for a property test, but the worklet is `.js` with no unit harness, so coverage is NONE.

### AUD-03 `eec185c28`

Root cause: all four Opus frame parsers read the two-byte length of a long frame (`flag & 0x80`) at absolute bytes 1-2 instead of the current frame's offset, so any long frame after the first skipped or truncated the rest of the buffer. The fix builds `new DataView(buffer, byteOffset)` and reads `getUint16(offset)`. A mixed short/long/short buffer is the canonical regression; a fast-check generator over frame lengths is the natural generalization.

The same commit reuses one ring `HTMLAudioElement` and pauses the previous ring before playing the next. `utils.behavior.spec.ts` covers the parser; `ring-player.behavior.spec.ts` covers only the failure path, so the reuse invariant is untested.

### AUD-04 `8ce813a3f`

Root cause: a timed-out player request rejected its promise but left `playState` in a transient state (`OPENING`, `STARTING`, ...). Every later operation then failed its state check, so one timeout killed audio until reload. The fix adds `playRequestTimeoutState`: open and close fall back to `CLOSED`, start and stop to `STOPPED`, pause to `STARTED`, resume to `PAUSED`. No spec asserts the restored state.

### AUD-05 `28ae6acb3`

A voice message whose file returns 404 made `weila_playSingle` return false with no event. The UI sets its playing indicator optimistically and clears it only on `PLAYING_END`, so the bubble stayed playing forever. The fix emits `PTT_PLAY_IND` / `PLAYING_END` / `SINGLE` on every refusal branch and logs the HTTP status. `tests/integration/audio-failure.spec.ts` pins the 404 case; it is env-gated. The other refusal branches (wrong `msgType`, ERR status, missing `pttData`) are not enumerated, so this row is PARTIAL.

### AUD-06 `c527854e7`

Root cause: `openRecorder` used the legacy callback `navigator.getUserMedia`, removed in current browsers and never called back in some embedded or automated contexts. The `startTalking` actor never settled, so the PTT machine sat in `startTalk` with no timeout. The fix uses `navigator.mediaDevices.getUserMedia` raced against a ten-second timeout and keeps the five-second worklet reply timeout.

Coverage is PARTIAL: `audio-manager.behavior.spec.ts` covers the timeout and a stream that resolves after it. No test asserts the legacy API is gone (the stubbed `navigator.mediaDevices` in every recorder test exercises the new path implicitly).

### AUD-07 `e4d009548`

`isInited` was set before the worklet modules loaded, so a failed `addModule` left a half-initialized context that the next `init` skipped. The fix loads both modules first, closes the context on failure, and only then assigns `audioContext` and sets `isInited`. No test injects an `addModule` failure.

### AUD-08 `a9f320903`

Core part: `pausePlay` accepted `STARTED` or `STARTING`, and `resumePlay` accepted `PAUSED` or `PAUSING`. A pause landing during `STARTING` replaced the worklet's starting state, swallowed `START_RSP`, and left the playback-start chain waiting forever. The fix requires the settled state only. UI parts fix the paused bubble target, tenths-of-a-second progress, and the swallowed progress-rejection.

Coverage is PARTIAL: `ptt-fsm.behavior.spec.ts` covers pause/resume and stop-after-pause. The UI formatting and the progress-rejection swallow are untested in core.

### AUD-09 `fbd83964e`, `e74127545`

Root cause: `AudioWorkletNode` ports subscribed with `addEventListener` stay closed until `start()` is called, and the spec has no auto-start for that path. The open response was never delivered, so `openPlayer` rejected after five seconds.

The fix calls `start()` on both the player and recorder ports and removes the public worklet workaround (`installWeilaAudioRuntimePatch`, `WL_AudioRuntimePatchOptions`, every public worklet copy, the playground opus copy and sync script). Regression is the right strategy: the test uses a fake port that delivers only after `start()`. `audio-manager.behavior.spec.ts` "starts the player port so the open response reaches the SDK" covers it.

### AUD-10 `39321f5f0`

The commit extracts shared browser audio setup into `createWeilaAudioInitController` and moves the `AudioWorklet` patches behind `installWeilaAudioRuntimePatch`. Cores:

- `ensureInitialized` returns a shared in-flight promise, so concurrent callers run one init.
- A failed init re-arms a one-shot gesture listener (`pointerdown`, `keydown`, `touchstart`).
- `validateWasmData` rejects an Opus resource whose first four bytes are not `00 61 73 6d`.

Coverage is PARTIAL. The current controller deliberately rechecks the real state on every call, and `audio-init-controller.behavior.spec.ts` pins that. The concurrent-promise dedupe, gesture re-arm and WASM magic check are untested. `config.behavior.spec.ts` covers WAV magic, not WASM.

### AUD-11 `e92a01dc3`

Two core changes. The player worklet's close handler set `this.state = PLAY_CLOSING` and then tested `this.state !== PLAY_STARTED`, which was always true; the fix snapshots `prevState` first. `playHistory` now awaits `initAudio()` before building and dispatching items. The playground also initializes audio after login and on session select.

Regression is right: the first bug is a one-line state-capture fix and the second is a call-order fix. Coverage is PARTIAL: `ptt-fsm.behavior.spec.ts` covers the realtime chain, but neither the worklet `prevState` nor the history init ordering has a direct spec.

### AUD-12 `16b2a76ea`

The prefetch hung off the server-storage path, so it only healed messages fetched after the feature existed. Any URL-only row already in IndexedDB stayed URL-only forever. The fix moves `prefetchAudioData(result)` onto the read result in `getMsgDatas`, so both fresh and preexisting rows are healed on every read, with in-flight dedupe. `tests/integration/audio-prefetch.spec.ts` plants a URL-only row directly in IndexedDB and asserts the next read emits `AUDIO_READY` with a positive frame count.

### AUD-13 `ba27904d0`

`weila_stopSingle` returned the internal `stopPlayAudio()` result without waiting for the PTT stop chain. The fix returns a `Promise<void>` that polls the PTT machine every 50 ms and resolves when it is `idle` or rejects after 5000 ms. `ptt-fsm.behavior.spec.ts` covers resolve-on-idle, resolve-when-already-idle and reject-on-timeout.

### AUD-14 `cfc439c13`

`weila_playSingle` and `weila_playHistoryList` computed the https-converted URL but passed the original http URL to `weila_fetchAudioData`, which mixed-content-blocked on https pages. The fix passes `audioUrl` after `replace(/^http(?!s)/, 'https')`. No spec asserts the scheme transform.

### AUD-15 `96baabf39`

Adds `calculateAudioDuration(frameCount)`: `0` for non-positive input, else `Math.max(1, Math.round(frameCount * 0.02))`, with a 20 ms Opus frame. A pure function, property-shaped, and covered by `utils.behavior.spec.ts` "rounds 20ms frames to whole seconds".

### BLD-01 `578f51955`

The worklet inline loader exported a function that returned a blob URL, but consumers imported the default and used it as a string. The loader now exports `URL.createObjectURL(...)` directly. Regression is right: `tests/dist-smoke.spec.ts` "worklet bundles register their processors" is the end-to-end check. A generator adds nothing to a loader contract.

### LINT-01 `d90a0ff50`, `392808cdd`

`WeilaMainFsmLoginModule` was exported but referenced only by its own module's deps interface, which tripped knip's unused-export gate. The fix drops `export`. No behavior.

### LINT-02 `0de0e1542`

Package, tsconfig and story lint fixes across core, UI and playground. No core source change.

### SCH-01 `7e01a4aea`

`proto_raws/buildjs.sh` was not rerunnable because it left generated files behind. The fix adds `oxfmt weilapb.js` before copying. Enforced by running the script, not by a property test.

### BLD-02 `64e292e1b`

Webpack `output.globalObject` changes from `this` to `globalThis`. Build config only.

### DEP-01 `1ad681d94`

`fix: update deps` touches two core files only to add a trailing newline. The dependency changes are outside core. No invariant.

### WIP-01 `6cca44d41` (`fix(WIP): opus cannot decode`)

UNCLEAR. The diff is mostly documentation (`docs/AUDIO_PLAYBACK_FLOW.md`) and playground worklets and wasm. The only core change is:

```diff
-            cb.reject(new Error('请求超时'))
+            cb.reject(new Error('请求超时 1'))
```

No invariant can be derived from a message rename, and the commit is marked WIP. Recorded for completeness, not as a candidate.

### REL-01 `79aac616d`, `54e150a86` (not core)

Release work: core becomes a peer dependency of the UI preview so `pkg-pr-new` can pin the preview version without an exotic subdependency. Only `packages/core/SDK_USAGE_DOC.md` is touched inside core.

### Non-core fixes excluded

263 fix-subject commits (222 unique subjects) do not touch core paths and are out of scope. Grouped by the scope in the subject line:

| Scope                                                                        | Unique subjects | Examples                                                                 |
| ---------------------------------------------------------------------------- | --------------- | ------------------------------------------------------------------------ |
| `(unscoped)` `fix: ...`                                                      | 148             | enterprise console fixes: i18n, forms, tables, membership, token refresh |
| `web`                                                                        | 37              | auth refresh, membership gating, test verification                       |
| `ui`                                                                         | 13              | chat history cap, PTT button, audio bubble                               |
| `playground`                                                                 | 7               | worklet patches, WASM cache, PTT flicker                                 |
| `electron`                                                                   | 5               | protocol registration, microphone permission, packaging                  |
| `web/agent`, `chat`, `ci`, `verify`, `contact`, `WlMsgList`, `ui,playground` | 12              | one to three subjects each                                               |

These were filtered by changed file path, not inspected for invariants. Any fix that touched both a non-core area and core is already in the table above (`MSG-09` is `fix(chat)`, `MSG-10` is `fix(core,ui)`, `MSG-11` is `fix(sdk/ui)`, `MSG-12` is an unscoped `Fix chat...`).

## Suggested next work, highest value first

Property-shaped and NONE, ordered by risk of regression:

1. MSG-03 unread badge, MSG-04 PTT unread, MSG-05 voice dedupe. One fast-check model over message sequences (incoming/outgoing, duplicate fragments, mark-read) can cover all three.
2. MSG-10 withdraw cleanup. Extend the existing hide test: assert the target is marked withdrawn, the control row is deleted, and a second pass is a no-op.
3. AUD-04 timeout state table. Enumerate every request event and assert the restored state.
4. AUD-02 worklet frame position. A small worklet harness over channel count and render quantum.
5. DB-05 `getLastMsgDatas` created-index equivalence. The msgId range is now property-tested; compare the created-index query against a naive filter too.
6. OSS-01 queue rejection and AUD-07 worklet init retry. Both are finite failure-injection properties.
7. MSG-06, MSG-07, MSG-14. Property tests over `(existing, incoming)` field presence.
8. MSG-13 and MSG-08. Cache-presence and session-type partition tests.
9. AUD-14 is a small, cheap fast-check property.
