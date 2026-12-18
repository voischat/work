# @vois/polyfill

ScriptProcessorNode-shaped polyfill for the AudioWorklet API, for WebView engines
without it (Chrome 70 floor). Zero runtime dependencies.

```ts
import { installAudioWorkletPolyfill } from '@vois/polyfill'

installAudioWorkletPolyfill()
```

The install is idempotent: engines that already expose `audioWorklet` are left
untouched. It attaches a shimmed `audioWorklet` (real `MessagePort` pair,
per-context module registry), publishes the `PolyfilledWorkletNode` class as
the global `AudioWorkletNode`, and routes source-node connects so the shimmed
node renders through a `ScriptProcessorNode` and stays in the render graph.

## Tests

- `pnpm -C packages/polyfill run test` — behavior and functional tiers; the
  functional tier drives the real SDK worklet bundles and the real opus wasm.
- `node scripts/verify/audioworklet-wpt/run.mjs` — the vendored WPT
  audioworklet suite under chromium 83 with the shim force-installed; 23/23
  assertions is the gate. Local tier, not in CI.
