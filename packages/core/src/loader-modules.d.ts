// Ambient declarations for modules that only exist after the Rspack loaders
// run: worklet bundles are inlined by worklet-inline-loader.ts (default
// export is the module URL), and wav/wasm files are emitted by
// type: 'asset/resource' (default export is the asset URL).
declare module '*.worklet.js' {
  const url: string
  export default url
}

declare module '*.wav' {
  const url: string
  export default url
}

declare module '*.wasm' {
  const url: string
  export default url
}

