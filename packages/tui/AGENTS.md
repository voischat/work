# AGENTS.md - @vois/weila-tui

Terminal Weila client: opentui + solid-js rendering over `@vois/weila-sdk-node`.
`src/app-host.ts` is the single store: a thin projection over the core (signals
for `auth` / `sessions` / `messages` / `focus` / `eventCount`), never a second
state machine. Components are dumb views; `src/keys.ts` is the only global
keymap; `src/demo-host.ts` is a canned `TuiHost` for `--demo` (no backend).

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
hosts and one `testRender` functional spec (session list, message panel swap).
No spec touches the real backend; live checks are manual, shared-account
discipline applies.
