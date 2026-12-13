# AGENTS.md - @vois/weila-sdk-ui

Published SDK component library. The public contract is `dist/` (JS + a single
precompiled `index.css`); consumers never see the source build pipeline.

## CSS pipeline

- Utilities come from UnoCSS (`uno.config.ts`, `presetWind3`). The `wl-*` theme
  colors are parsed at config load from the `:root` block in `src/style.css` —
  that file is the single source of truth for design tokens; add a `--wl-*`
  var there and it becomes usable as `bg-wl-<name>` immediately. Numeric
  suffixes nest automatically (`--wl-fill-2` → `bg-wl-fill-2`).
- `src/style.css` carries no framework directives — just tokens (light/dark)
  and the floating-vue dark overrides. Component utilities live only in
  template `class` attributes; there is no `@apply` and no preflight/reset by
  design (the host app owns the reset).
- `scripts/build-css.ts` (run by the tsdown `build:done` hook) composes
  `dist/index.css` = tokens + generated utilities + SFC styles
  (`dist/component.css` from tsdown) + floating-vue's stylesheet, then deletes
  `component.css`. The hook fires once per output format; a missing
  `component.css` means a later run already composed it — exit without
  touching anything. Never point tsdown's `css.fileName` at `index.css`: the
  hook would re-read its own output and duplicate every rule.
- The output is flat static CSS (no cascade layers, no `@property`) so the
  Chrome 70 pipeline downstream does not need layer unwrapping.
- Storybook loads the same tokens + `virtual:uno.css` through the `unocss/vite`
  plugin wired in `.storybook/main.ts` (`viteFinal`).
