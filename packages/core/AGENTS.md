# AGENTS.md - Weila SDK Development Guide

## Project Overview

**微喇网页SDK (Weila Web SDK)** - A TypeScript-based SDK for Weila communication platform with WebSocket networking, audio processing, protobuf messaging, and IndexedDB storage.

**Package Manager**: pnpm (pnpm-lock.yaml in monorepo root)
**Build Tool**: Rspack 2 with SWC
**Language**: TypeScript (target: ESNext, strict mode: on through `tsconfig.base.json`)

---

## Build Commands

### Production Build

```bash
pnpm run build
```

Builds the worklet bundles first, then the four ESM entries with Rspack, then declarations with `tsc`. Output: `dist/sdk.mjs`, `dist/sdk-data.mjs`, `dist/sdk-log.mjs`, `dist/sdk.d.ts`, and `dist/worklets/*.iife.js`.

### Development Build

```bash
pnpm run build:dev
```

Builds the same artifacts in development mode with source maps, written to `dist`.

### Type Checking

```bash
pnpm run typecheck
pnpm run typecheck:tsc
```

`typecheck` runs `tsrs` and is the gate. `typecheck:tsc` runs the TypeScript compiler as a cross-check. The repo gates also run `typecheck:parity` and `typecheck:strict-budget`.

### Testing

Invariants live beside their module as `*.property.spec.ts` and use fast-check's named exports. `docs/bug-property-map.md` maps every historical fix to its invariant and test; `docs/invariants.md` records what is proven, tested, or refuted. Add a property test when a change fixes a bug that can be stated as a general rule.

Behavior tests drive one public interface and assert observable results; they live beside the module as `*.behavior.spec.ts`. Functional tests drive a complete flow through real modules with fakes only at system boundaries and use `*.functional.spec.ts`. The repo-level `TESTING.md` is the contract; project modules are never mocked, and `pnpm lint:tests` rejects an unclassified test file.

The built bundle is smoke-tested in Chromium with Playwright (`pnpm test:dist`). The real-backend suite under `tests/integration` runs with `pnpm test:integration` and skips when `.env.integration` is absent. `pnpm run mutation` runs Stryker over the audio and proto helpers with a 90 percent break threshold; add a test before adding a branch to those files.

---

## Project Structure

```
packages/core/
├── src/
│   ├── audio/          # Audio processing, Web Audio API, Opus encoding
│   ├── database/       # Dexie (IndexedDB) for local storage
│   ├── fsm/            # XState finite state machine definitions
│   ├── log/            # Logging utilities
│   ├── main/           # Core SDK logic, modules, networking
│   ├── proto/          # Protobuf message wrappers and utilities
│   ├── assets/         # Binary resources (WASM, audio files)
│   ├── sdk.ts     # Main SDK entry point
│   ├── sdk-data.ts
│   ├── sdk-log.ts
│   └── compile-config.ts
├── dist/               # Build output (ESM bundles, assets, worklets)
├── tests/              # Dist smoke test and the real-backend integration suite
├── scripts/            # Lint and typecheck budget gates
├── docs/               # SDK documentation
├── tsconfig.json       # TypeScript configuration
├── rspack.config.mts   # Rspack build configuration
├── rspack.worklets.config.mts
└── worklet-inline-loader.ts
```

### Module Path Aliases

Configured in both `tsconfig.json` and `rspack.config.mts`:

- `fsm/*` → `src/fsm/*`
- `log/*` → `src/log/*`
- `main/*` → `src/main/*`
- `db/*` → `src/database/*`
- `proto/*` → `src/proto/*`
- `audio/*` → `src/audio/*`

**Always use these aliases** for imports within the project.

---

## Code Style Guidelines

### Naming Conventions

- **File names**: kebab-case. Do not prefix with `weila_` and do not suffix with `module`.
- **Variables/Functions**: `camelCase` (e.g., `weila_init`, `sendPbMsg`, `processSendingPbMsg`)
- **Classes/Interfaces/Types**: `PascalCase` (e.g., `WeilaCore`, `WL_IDbUserInfo`, `WLPlayerState`)
- **Constants/Enums**: `SCREAMING_SNAKE_CASE` (e.g., `WL_DB_MSG_DATA_STATUS_ERR`)
- **Prefixes**: Weila-specific types/interfaces use `WL_` prefix (e.g., `WL_PbMsgData`, `WL_LoginParam`)

### Import Organization

Organize imports in this order (do NOT alphabetize within groups):

1. **External libraries** (npm packages like 'xstate', 'dexie', 'long')
2. **Internal types/interfaces** (grouped by source file)
3. **Internal modules** (using path aliases like 'main/', 'proto/', 'db/')

Example:

```typescript
// External libraries
import { fromPromise } from 'xstate'
import Long from 'long'

// Internal types
import { WL_CoreInterface, WL_LoginParam, WL_LoginResult } from 'main/internal-data'

// Internal modules
import { createLogger } from 'log/logger'
import { WLConfig } from 'main/config'
```

### TypeScript Style

- **Explicit typing**: Always provide type annotations for function parameters and return types
- **Interfaces over types**: Use `interface` for object shapes, reserve `type` for unions/intersections
- **No implicit any**: Strict mode is on, so an implicit `any` fails the gate
- **Generics**: Use for collections (`Promise<boolean>`, `Map<number, T>`)
- **No type suppression**: Avoid `as any` and `@ts-ignore`. Declare loader-produced modules in `src/loader-modules.d.ts` instead.

### Function Declarations

- **Class methods**: Use `function` keyword with visibility modifiers (`public`, `private`)
- **Callbacks/inline functions**: Use arrow functions
- **Async operations**: Prefer `async/await` over raw Promises

Example:

```typescript
// Class method
public async weila_init(): Promise<boolean> {
    // ...
}

// Callback
callback.resolve = (value: any) => {
    // ...
};
```

### Error Handling

- **try/catch**: Wrap async operations and potential failures
- **Error logging**: Use `log.error()` (from log module) before rejecting/throwing
- **Promise rejection**: Return `Promise.reject(new Error(message))` for async failures
- **Error message format**: Structured strings like `"RET_CODE:${code}-MESSAGE:${msg}:END"`
- **No custom error classes**: Use standard `Error` objects

Example:

```typescript
try {
  await WLConfig.loadResource()
  callback.resolve(true)
} catch (e) {
  log.error('加载数据失败', e)
  callback.reject(e)
}
```

### Comments

The repository's `no-comments` lint rule allows only tool directives, legal headers, `SAFETY:` rationale and bare links. Put the reason in the code or the commit message instead of a comment.

---

## Special Considerations

### Services

Domain services are factories: `createLoginModule(coreInterface)`, `createSessionModule(coreInterface)`, and so on. `createWeilaCore()` composes them and returns the public API object; `WeilaCore` is a type, not a class. Do not reintroduce classes for domain services. Keep resource wrappers (Dexie, AudioWorklet, WLAudio, the network worker) as classes.

### State Machines

`src/fsm/machines.ts` defines the machines. `src/main/main-fsm-host.ts` and `src/main/ptt-fsm.ts` build them with factory functions (`createMainFsmMachine`, `createPttFsm`), not classes. Keep playback and login state in the machine context; do not reintroduce host fields or a pointer back to the host.

### Web Workers

- Worker files use `.worker.ts` suffix (e.g., `network.worker.ts`)
- Import `main/network.worker` directly. The module declaration lives in `src/loader-modules.d.ts`.
- Configured with `worker-rspack-loader` in `rspack.config.mts` and inlined as a Blob

### Worklets (Audio)

- Worklet files use `.worklet.js` suffix
- `rspack.worklets.config.mts` builds each worklet as a standalone IIFE, and `worklet-inline-loader.ts` embeds the result as a Blob URL factory

### Bundle Boundaries

`ali-oss` is externalized and imported dynamically so it never enters the eager bundle. `tests/dist-smoke.spec.ts` fails if it reappears in `dist/sdk.mjs`, and `scripts/load-bench.ts` (run with `pnpm run bench:load`) measures the cold-load result in Chromium under Fast 3G and 4x CPU throttling. Record load changes in `docs/perf-load.md`.

### Binary Assets

- WASM files (`.wasm`) and audio files (`.wav`) loaded as `asset/resource`
- Placed in `src/assets/` directory
- Rspack outputs to `dist/assets/[name][ext]` with no content hash, so consumers can copy the directory

### Environment Variables

- `rspack.config.mts` reads optional `APPID`, `APPKEY` and `WSS` values from a gitignored `.env`, then injects them with `rspack.DefinePlugin`
- The file does not exist by default. The SDK must not embed app credentials, so consumers pass `appId` and `appKey` to `weila_init`.
- Access the injected values through `process.env.VARIABLE_NAME`

---

## Integration Guidelines

### For VUE 2/3 Projects

- Use `markRaw()` to wrap the createWeilaCore() instance (avoid Proxy wrapping)
- Import dynamically: `const weilaModule = await import('weilasdk');`
- Initialize logger: `setLogLevel('debug');`

### For UniApp Projects

1. Copy `public/assets/` resources to `static/weilasdk/`
2. Call `setConfigData()` before createWeilaCore() to remap asset paths
3. Add a bundler rule for `.wasm` files using asset modules

### Proxy Configuration

Required API endpoints:

- `/v1` → `http://webapi.weila.hk:8080/`
- `/audio` → `https://weilaaudio.oss-cn-shenzhen.aliyuncs.com`
- `/avatar` → `https://weilaavatar.oss-cn-shenzhen.aliyuncs.com`
- `/ptt` → `https://weilaspeech.oss-cn-shenzhen.aliyuncs.com`

---

## Common Tasks

### Adding New Services

1. Create a service file in `src/main/` (e.g., `new-feature.ts`). Do not add a `module` suffix.
2. Define a factory that takes `WL_CoreInterface` and returns the service object
3. Import and initialize in `core.ts`
4. Export public API in the service and re-export in `sdk.ts`

### Updating Protobuf Definitions

1. Modify proto files in `src/proto/proto_raws/`
2. Regenerate `weilapb.js` and `weilapb.d.ts` with protobuf compiler
3. Update wrappers in `src/proto/pb-*.ts` if message structure changed

### Adding Database Tables

1. Define interface in `src/database/db-data.ts` (prefix with `WL_IDb`)
2. Add table schema in `src/database/db.ts` (extend WeilaDB class)
3. Use Dexie API for queries (`.where()`, `.toArray()`, `.put()`, etc.)

---

## Verification Checklist

Before committing changes, run these from the repo root:

- [ ] `pnpm run typecheck:sdk` and `pnpm run typecheck:tsc` pass
- [ ] `pnpm run lint:sdk` reports 0 errors and stays within the warning budget
- [ ] `pnpm run test:sdk` passes
- [ ] `pnpm run build:sdk` succeeds
- [ ] No `@ts-ignore` or `as any` added
- [ ] Public APIs are exported from the entry points
- [ ] Import paths use configured aliases, not relative `../../` paths
- [ ] Failures are logged with `log.error()`
- [ ] No `console.log`; use `createLogger` from `log/logger`
