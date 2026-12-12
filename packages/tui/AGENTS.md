# AGENTS.md - @vois/weila-tui

Terminal Weila client: opentui + solid-js rendering over `@vois/weila-sdk-node`,
styled after Claude Code's TUI: borderless content-first panels, the accent
color (`THEME.accent`, Claude orange) on cursors and badges, dim metadata next
to bright content, a single rounded-corner composer box, and dim hint/status
footer lines. Design tokens live in `src/theme.ts` — do not hardcode colors.
`src/app-host.ts` is the single store: a thin projection over the core (signals
for `auth` / `sessions` / `messages` / `focus` / `draft` / `eventCount`), never
a second state machine. Components are dumb views; `src/keys.ts` is the only
global keymap; `src/auth-store.ts` is the only module that touches the file
system; `src/demo-host.ts` is a canned `TuiHost` for `--demo` (no backend, one
message of every type in the 消息演示 session).

## Rich messages

- `src/messages/registry.tsx` maps every `WL_IDbMsgDataType` to a view
  component through `MESSAGE_RENDERERS`; `Messages.tsx` only builds the frame
  (time, sender, mine) and looks the view up. Do not branch on `msgType`
  outside that table.
- Audio and PTT durations come from `calculateAudioDuration` (frame counts at
  20 ms per frame) as re-exported by `@vois/weila-sdk-node`; file sizes format
  through `src/messages/format.ts` (B/KB/MB/GB).
- Image and video render through the `image` intrinsic with `fit: "fit"` and
  `protocol: "auto"` (kitty → sixel → blocks). Sources prefer `fileThumbnail`
  over `fileUrl` and upgrade `http://` to `https://`. A missing source or an
  `onError` falls back to the `[图片]/[视频] 文件名` text label; the demo
  image is a data URL (`src/messages/demo-image.ts`) so `--demo` renders
  offline.
- Withdraw, service, switch, command and unknown messages render as gray
  system lines. Withdraw copies 你/对方 by sender; service payload copy
  (加入/离开会话, 群聊已解散, 告警 titles) mirrors `packages/ui`'s i18n.

## Saved accounts

Successful real logins persist to `~/.voischat/tui-auth.json` so a relaunch is
select plus Enter. Tests point `WEILA_TUI_AUTH` at a temp file; that env var
overrides the path for runs too.

- Each entry under `accounts` carries `label` (optional), `appId`, `appKey`,
  `account`, `password`, `countryCode`, `md5`, `webSock` (optional) and
  `lastUsedAt`. Unknown fields survive every rewrite.
- `recordSuccessfulLogin` upserts on `account` + `appId` + `webSock` with a
  fresh `lastUsedAt`; a failed login never writes, and `--demo` never touches
  the file. Writes go through a temp file plus rename at mode 0600.
- A missing or corrupt file reads as an empty list. The next successful save
  overwrites it. `loadSavedAccounts` sorts by `lastUsedAt` descending, so the
  login screen focuses entry 0 first.
- `webSock`, `countryCode` and `md5` are recorded for reference only. A
  saved-entry login replays the launch-time host and options: the backend is
  created once in `main.tsx`, so `webSock` comes from `WEILA_TEST_WSS` at
  launch, not from the entry.
- Login screen: rows show `label (account)` plus a masked password, highlight
  on focus or hover, and log in on click or Enter. With entries present the
  focus starts on `saved` at cursor 0; Tab cycles saved → appId → appKey →
  account → password and wraps. `d` on the saved list deletes the focused
  entry through `removeSavedAccount`.

## Session list sourcing

The sessionList subscription hands over the in-memory list; the store applies
that payload immediately and then enriches from `weila_getSessionsFromDb`
(lastMsgData, profile-resolved names). The enrichment retries once after
1.5 s because the sync's prepare-done trigger can land before the session
rows are committed to Dexie. Known limitation: the SDK sync carries no peer
user profiles (`weila_getUserInfos` stays empty for them), so unknown
senders and sessions render as raw numeric ids until a corp profile
resolver is wired in — the console does exactly that with its own API.

## Input and mouse

- `src/keys.ts` handles Tab (cycle focus), Ctrl+C (quit), Esc (refocus the
  session list), PageUp/PageDown (scroll the messages scrollbox one viewport),
  arrows and `q` on the session list, ArrowUp/ArrowDown in the composer
  (recall sent messages, last 50 kept in the store via `recallSent`), and
  before login ArrowUp/ArrowDown, Enter and `d` on the saved-account list.
  The scrollbox hands its renderable to the keymap through the `MessageScroller`
  holder created in `main.tsx`.
- The composer draft lives in the store (`draft` / `setDraft`); the input's
  `onInput` ignores echoes of programmatic value changes, otherwise recall
  resets after every recalled keystroke render.
- Session rows select on `onMouseDown` (focus stays put), highlight on
  hover, and carry the unread count as a yellow `●n` badge; the composer
  focuses on click. Wheel scrolling over the messages panel is native to the
  scrollbox; sticky scroll already releases on upward scroll, so the app adds
  no unstick handling.

## Runtime contract

- Node >= 26.4.0 (opentui loads its renderer through `node:ffi`); the subtree
  pins it in `.mise.toml`, and mise applies it by directory: run commands as
  `mise -C packages/tui exec -- pnpm run start` (or `cd packages/tui` first).
  Bare `pnpm -C packages/tui …` from the repo root still resolves the root's
  Node 24 and the workers die on the ffi flag.
- `--conditions=browser` is load-bearing: without it solid-js resolves its
  server runtime and the UI wedges after one frame, silently. `start`, `demo`
  and the vitest workers bake the flag in; never launch `dist/main.js` bare.
- `process.stdout.isTTY` guard in `src/main.tsx`: non-TTY output wedges the
  renderer; the app refuses with exit 1 instead.
- Build compiles TSX with babel-preset-solid (`moduleName: @opentui/solid`,
  `generate: universal`) plus `@babel/preset-typescript`, ESM out, no bundler.
  `scripts/build.mjs` also resolves relative import specifiers to `.js` for
  plain Node ESM and prepends the bin shebang on `dist/main.js`.
- JSX types come from `@opentui/solid/jsx-runtime` (`jsxImportSource` in
  tsconfig), while the babel transform emits imports from `@opentui/solid`;
  the two disagree on purpose. `testRender` from `@opentui/solid` renders
  headless in vitest with the same flags (`poolOptions.forks.execArgv`).
- The CLI's env convention applies: `WEILA_TEST_APP_ID` / `WEILA_TEST_APP_KEY`
  / `WEILA_TEST_ACCOUNT` / `WEILA_TEST_PASSWORD` / `WEILA_TEST_WSS` /
  `WEILA_TEST_MD5` prefill login. Typed appId+appKey fields override the env
  pair through `weila_setAuthInfo` before `weila_login`.

## Testing

`pnpm -C packages/tui run test` runs the store behavior specs against fake
hosts plus functional specs: message-registry rendering per type (fixtures in
`tests/fixtures.ts`), the keyboard matrix, mouse selection/hover/wheel through
testRender's live input parser, and `tests/pty-output.functional.spec.ts`,
which drives the built `--demo` app in a pseudo terminal via
`scripts/pty-drive.py` (python3, needs `dist/` — CI builds first) and asserts
on observed bytes including kitty graphics commands under
`OPENTUI_IMAGE_PROTOCOL=kitty`. Injected SGR wheel bytes do not scroll in that
pty path; wheel coverage lives in the testRender raw-byte spec. No spec
touches the real backend; live checks are manual, shared-account discipline
applies.
