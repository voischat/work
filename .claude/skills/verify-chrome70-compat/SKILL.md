---
name: verify-chrome70-compat
description: Prove the Weila Work console still works on Chrome 70, the mobile WebView floor. Downloads a pinned Chromium 70.0.3538.0, serves the production dist through the preview proxy, drives the real UI with the QA account, checks message/app/modal flows, and pixel-compares modern Chrome against Chrome 70. Use after changing the build target, runtime polyfills, flex-gap fallback, mobile shell, message list, modals, form actions or table cards; also when a Chrome 70 report arrives.
---

# Verify Chrome 70 compatibility

The product rules live in `apps/website/AGENTS.md` under "Chrome 70 兼容". This skill holds the verification tools that were moved out of the app: the pinned browser, CDP client, UI checks, pixel comparison and the CSS budget.

## Prerequisites

- macOS. The pinned Chromium 70 build is macOS-only; the download is checked against a sha256 and cached in `~/.cache/weila-compat`.
- Node 24 and a built website: `pnpm build:web`.
- Stage QA credentials: `source ~/.voischat/env.sh` (`WEILA_QA_ACCOUNT`, `WEILA_QA_PASSWORD`).
- A preview server, or pass `--url`. Start one with:

```bash
WEILA_API_ORIGIN=https://api.voischat.cn pnpm -C apps/website exec vite preview --port 4173 --strictPort --host 127.0.0.1
```

The Vite **dev server is not a Chrome 70 surface**: its HMR client uses modern syntax and white-screens in Chrome 70. Always verify the built `dist` through `vite preview`.

## Commands

Run from the repo root. All accept `--url <preview-url>`, `--port <port>` and `--out <dir>`.

| Command | What it checks |
|---------|----------------|
| `node .claude/skills/verify-chrome70-compat/verify.ts` | Static dist gate: ES2019 syntax plus dynamic import/import.meta, no `?.`/`??`/logical assignment/class fields; embedded Worker and AudioWorklet strings; every missing API is in `apps/website/src/compat/polyfills.json`; CSS budget; classic inline polyfill present in `dist/index.html`. `--self-test` runs 18 calibration cases; `--write` lowers CSS counts after a fix |
| `node .claude/skills/verify-chrome70-compat/run.ts` | UI gate: downloads and checks Chromium 70, logs in at `390×844`, walks `/home`, `/contact`, `/workbench`, `/workbench/message`, `/message`; opens the first individual chat and the last group chat (row height ≥ 40px, composer, scrolling, image messages); checks the app-management danger delete action, right-aligned table card actions, the create modal max-height and right-aligned action, and a tall member modal that fits the viewport |
| `node .claude/skills/verify-chrome70-compat/visual.ts` | Pixel gate: modern Google Chrome is the reference, Chromium 70 the candidate. Captures login, the mobile routes, the message list, an open chat, the application page, the create modal and the member modal. `--write` updates `visual-budget.json` after reviewing the diff |

Outputs land in `.claude/skills/verify-chrome70-compat/artifacts/<prefix>-<timestamp>/` (gitignored): screenshots, `report.json` or `visual-report.json`, and `diff-*.png` for the pixel gate. A failure exits 1.

## Budgets and polyfills

- `chrome70-budget.json` lists the accepted CSS gaps with a count ceiling and a reason. Fixing a gap: lower the counts with `--write`. A new unbudgeted feature fails the gate, so add it only with a reviewed reason.
- `visual-budget.json` holds a per-surface diff ratio. The five main pages sit at 0.05%; the message list and chat are looser because of font antialiasing and default avatar rendering; modals are measured separately. Tighten with `--write` after a fix.
- `apps/website/src/compat/polyfills.json` is the single API manifest. Standard ESLint `compat/compat` reads it in `lint:web`, and the static gate reads it for the bundle. Adding a Chrome 70 API means: implement and unit-test it in `src/compat/chrome70.ts`, list it in the manifest, then run this skill.

## What the UI gate exercises

- Login with the QA account and the consent checkbox.
- The five mobile routes with no horizontal overflow, a visible tab bar and no uncaught errors.
- Message list with three QA sessions, an individual chat (text and audio bubbles), and a group chat with image messages.
- Application management: danger delete action at the right edge, create modal content height, max-height and right-aligned submit, and a tall member modal that scrolls internally instead of collapsing.

## Notes

- Chrome 70's flexbox shrinks column flex items inside scroll containers. Message rows and session items carry `shrink-0`; keep it.
- The flex-gap fallback stacks the gap on top of existing child margins; removing that behaviour reintroduces the 16px composer offset.
- The static gate scans embedded worker sources because the SDK build inlines them as strings; the website's `chrome70` target cannot rewrite string contents.
