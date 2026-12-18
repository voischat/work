# Weila Monorepo Agent Guide

Weila Web SDK and the enterprise console in one pnpm workspace: the SDK packages under `packages/`, the console in `apps/website`, and the SDK playground in `apps/playground-vue3`.

## Ownership

You own this codebase and will keep working in it over time. Leave each area better than you found it. Fix the root cause, delete the dead branch, and keep the gates green. Before you add a guard, a layer or a compatibility shim, try the smallest structural change that removes the problem. Record decisions that outlive the task in the nearest `AGENTS.md`.

## Area guides

- `packages/core/AGENTS.md` covers the SDK internals, aliases and build steps.
- `packages/core-node/AGENTS.md` covers the Node face, the NoAudio default and the headless tier.
- `packages/tui/AGENTS.md` covers the terminal client's node:ffi runtime, the `--conditions=browser` trap and its headless tests.
- `apps/website/AGENTS.md` covers the console's stack, UI, mobile layout and Chrome 70 floor.
- `TESTING.md` is the test contract.

`packages/shared`, `packages/core-runtime`, `packages/vite-plugin-compat` and `packages/oxlint-config` are internal-only: consumed as workspace source and never published. `packages/core-runtime` owns the environment-neutral SDK runtime (database, fsm, log, main services, proto, `sdk-data`/`sdk-log` and the default assets); `@vois/weila-sdk-core` keeps the browser face and composes the audio concretions in its zero-arg `createWeilaCore()`. `@vois/weila-sdk-node` owns the Node face: `createNodeCoreHost` composes the runtime with injectable `WL_AudioPort`/`WLRingPlayer` ports behind an honest NoAudio default, and its `tests/headless/` runs the real-backend integration tier in plain Node (`packages/cli` consumes the same face). `vite-plugin-compat` pins JS/CSS build targets and, given a polyfill module, bundles it with Oxc into a classic inline `<head>` script. `oxlint-config` holds the self-made lint rules: the anti-slop Oxlint plugin, the shared no-comments rule and the no-ref rule.

## Toolchain

- Dependencies use `catalog:` in `pnpm-workspace.yaml`; `pnpm run manifests` rejects a literal range, a duplicate dependency, or an unknown catalog. The two-catalog split and the Oxlint pin carry their reasons beside the versions in that file.
- Source files are TypeScript only: `pnpm run lint:no-js` bans every tracked `.js`/`.mjs`/`.cjs`, with generator outputs (pbjs, emscripten, tsnapi) exempted by reason in `scripts/no-js-files.ts`. Node 26 runs TypeScript directly, so scripts and configs need no build step.
- Software composition analysis runs through Dependabot alerts; its update and security-PR jobs are disabled because it cannot edit pnpm catalog entries. Bump with `pnpm up` or a catalog edit, then run the full gates and the Chrome 70 static gate (`node .claude/skills/verify-chrome70-compat/verify.ts`). Pin transitive security floors in the `overrides` block; `pnpm audit` must stay clean.

## Local environment

- Ignored env files: `apps/website/.env` (optional `VITE_WEB_SOCK` override), `apps/playground-vue3/.env` (`VITE_WEILA_WSS`, `VITE_WEILA_APP_ID`, `VITE_WEILA_APP_KEY`), `packages/core/tests/integration/.env.integration` (`WEILA_TEST_*`), and `~/.voischat/env.sh` (`WEILA_QA_ACCOUNT`, `WEILA_QA_PASSWORD`, sourced from `~/.zshrc`; add `CLOUDFLARE_API_TOKEN` there for local deploys).
- `pnpm env:setup` renders the repo files from 1Password (Personal vault, item `Weila Work env`). Templates in `env/` hold only `op://` references and are safe to commit; outputs are mode 0600. It needs an unlocked 1Password desktop app or `eval $(op signin)`.
- `packages/core/.env` deliberately does not exist. The SDK bundle must not embed app credentials; consumers pass `appId`/`appKey` to `weila_init`.
- Claude Code worktrees copy the three env files through `.worktreeinclude`. Other worktree tools do not, so run `pnpm env:setup` in a fresh worktree.
- Three environments: **dev** (`pnpm dev`) is the LAN integration backend at `https://192.168.0.106` with the tiered pool accounts 16675440001-4 (`WEILA_POOL_PASSWORD`, see the `verify-account-pool` skill); **stage** (`pnpm dev:prod`) is the same Vite server with the production profile pointed at `https://api.voischat.cn` and the QA account; **prod** is the deployed build on the same backend. `WEILA_API_ORIGIN` (or the older `WEILA_V2_PROXY`) retargets all three proxies.
- The verification skills read `WEILA_QA_ACCOUNT` / `WEILA_QA_PASSWORD` from the environment; keep real values out of git.

## Testing

`TESTING.md` is the contract; `pnpm lint:tests` rejects an unclassified test file. Run tests from the package that owns them (`pnpm -C packages/core exec vitest run ...`); the root has no vitest binary. After a change, run `vitest run --since-last-run`; before finishing, run the whole suite once.

## Gates

Every change must keep `.github/workflows/gates.yml` green; run the same commands locally before finishing. `lint:workflows` runs jactionlint's default profile; bump pinned actions with `jactionlint update --apply`. Its one accepted finding, `deploy.yml`'s `workflow_run` trigger, is ignored with a reason in `.github/jactionlint.yaml`.

## Releases and deployments

Tags drive `release.yml`: `vX.Y.Z` releases the console, and `@vois/weila-sdk-core@X.Y.Z` / `@vois/weila-sdk-node@X.Y.Z` / `@vois/weila-sdk-ui@X.Y.Z` / `@vois/polyfill@X.Y.Z` release the packages. `pnpm release`, `pnpm release:core`, `pnpm release:node`, `pnpm release:ui` and `pnpm release:polyfill` bump, commit, tag and push through bumpp. npm is not a release channel; package tags attach the packed tarball and console tags attach `weila-work-web_X.Y.Z.tar.gz`, both as GitHub Release assets.

`deploy.yml` builds and deploys all four sites after Gates succeeds on `main`; production only, no per-PR previews. The SPA workers proxy `/v1/*` and `/v2/*` to `https://api.voischat.cn` through `infra/cloudflare/proxy-worker.ts`.

## Skills

Agent skills live in `.claude/skills/`. The verification skills drive the real console through ego-browser: start `pnpm dev:prod` and read the `Local:` URL from its log instead of assuming a port. `.claude/skills/verify-weila-work-web/features/` maps user-facing features to their drive recipes.
