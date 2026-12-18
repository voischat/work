# AGENTS.md - @vois/polyfill

AudioWorklet polyfill over ScriptProcessorNode for WebView engines without the
API (Chrome 70 floor). Zero runtime dependencies. `installAudioWorkletPolyfill()`
is idempotent and inert on engines that already expose `audioWorklet`, so it is
safe to call from any host before touching audio.

## Sealed behavioral contracts

The shim's SAFETY comments are the executable record. The contracts were sealed
on the app-webview-next device-chat lane (handoff brief:
`docs/engineering/polyfill-to-work-handoff.md` in that repo) and must keep
holding through any change to the shim:

1. delivery reaches both `port.onmessage` and `addEventListener` receivers, and
   the processor's receiver re-homes from the base-class detached port onto the
   shared port pair
2. payloads are structurally cloned at postMessage time (recorder frames alias
   the wasm heap; without the clone every frame is the last one)
3. module registrations are scoped per context (WeakMap)
4. constructing a node for an unregistered name throws an `InvalidStateError`
   DOMException
5. the node surface carries numberOfInputs, numberOfOutputs, channelCount,
   channelCountMode, channelInterpretation
6. construction auto-connects to `ctx.destination`
7. `process()` receives canonical channel arrays covering every output channel;
   `return false` releases the node and silences it
8. a throwing onmessage receiver never starves the other receivers
9. `audioWorklet.port` is a real MessagePort, and module scope receives the
   `port` param during evaluation
10. `registerProcessor` sits on globalThis only inside the eval window
11. anything that embeds the shim source into a preload must JSON.stringify it,
    never template-interpolate it (the shim's error messages contain backticks)

## Verification tiers

- `pnpm -C packages/polyfill run test` runs the behavior and functional tiers.
  The functional tier reads real worklet bundles from
  `node_modules/@vois/weila-sdk-core/dist/worklets` (pnpm workspace symlink) and
  the opus wasm from `@vois/weila-sdk-runtime/src/assets/opuslibs.wasm`
  (workspace source). Turbo's `test` task builds core first; `pnpm install`
  produces the same artifacts through postinstall.
- The vendored WPT suite is a local tier, not in CI:
  `node packages/polyfill/scripts/verify/audioworklet-wpt/run.mjs` forces the
  shim into chromium 83 via CDP preload (default binary
  `~/.vois/tools/chrome-sweep/browsers/83/chrome-mac/Chromium.app/Contents/MacOS/Chromium`,
  override with `--chrome` or `CHROME_83`). 23/23 assertions across the 5 files
  is the gate. Run it alone: the runner binds a fixed CDP port (19971), so two
  runner instances collide, and the handoff lane saw runner-level flake when
  other suites ran on the same checkout. `debug.mjs` is the single-page probe
  used to diagnose that suite.
