# @vois/weila-cli

在 Node 里直接驱动 `@vois/weila-sdk-node` 的测试 CLI。它消费
`@vois/weila-sdk-node`（`dist/node.mjs`，包内 `createNodeCoreHost` 组合
runtime 并默认 NoAudio），IndexedDB 用 `fake-indexeddb`，
WebSocket/fetch 用 Node 原生实现，不需要浏览器。

## 运行前提

1. `packages/core-node` 先构建出 `dist/node.mjs`（根目录 `pnpm run build:sdk` 会自动完成）。
2. 凭证走环境变量（与 `packages/core/tests/integration/.env.integration` 同名）：
   `WEILA_TEST_ACCOUNT`、`WEILA_TEST_PASSWORD`、`WEILA_TEST_APP_ID`、
   `WEILA_TEST_APP_KEY`、`WEILA_TEST_WSS`、`WEILA_TEST_COUNTRY_CODE`、
   `WEILA_TEST_MD5`。也可以用 `--env <file>` 加载，或用 `--account/--password/...`
   直接传。

## 命令

```
weila init                                    初始化 core 并加载内置资源（不需要后端）
weila login [account]                         登录
weila logout                                  退出登录
weila sessions                                列出已同步会话
weila messages <sessionId> <sessionType>      拉取会话消息（--count --from）
weila send-text <sessionId> <sessionType> <text>
weila send-audio <sessionId> <sessionType>    裸数据音频（--frames --bytes），不需要麦克风
weila start-session <peerUserId> <sessionType> [--name --avatar --member-count]
weila get-setting <sessionId> <sessionType>
weila set-setting <sessionId> <sessionType> [--mute|--no-mute] [--tts|--no-tts]
weila mark-read <sessionId> <sessionType> <msgId>
weila call <method> [jsonArgs]                调用任意 core API，参数是 JSON 数组
weila repl                                    交互式 REPL（上下文 core / weila / events）
```

全局选项：`--json`（单行 JSON 输出，便于脚本与 agent 消费）、`--env <file>`、
`--log-level <debug|info|warn|error>`（SDK 日志走 stdout；与 `--json` 一起用时
注意日志会混入输出）、`--web-sock <url>`、`--app-id/--app-key`、
`--account/--password/--country-code/--md5`。

除 `init` 外的命令都会在有凭证时自动登录，结束时自动登出，因此每条命令都是
一次完整的 init→login→操作→logout 循环，进程间没有共享状态（fake-indexeddb
只在内存里）。

## 示例

```bash
pnpm exec weila init --json
pnpm exec weila sessions --json
pnpm exec weila send-text 7001... 1 "hello" --json
pnpm exec weila call weila_getOnlineFriends --json
```

`call` 是万能后门，覆盖没单独做成子命令的 API；REPL 适合人工探索。

## 设计说明

- 网络层来自 runtime 源码的内联 `Network` 类：Node 没有 Web Worker，core 在
  `self` 不存在时以内联模式运行同一个类（见 runtime 的 `network.worker.ts`）。
- 内置的 wav/wasm 资源在 Node 构建里内联为 data URL，`weila_init` 的
  `loadResource` 不需要任何静态服务器。
- 音频（AudioContext/AudioWorklet/麦克风）在 Node 里不可用，host 默认 NoAudio；
  消息类命令不碰音频。对讲（requestTalk）与播放要注入真实音频
  （见 `packages/core-node` 的 headless audio 注入）。
- CLI 自己的行为冒烟在 `packages/core-node/tests/headless/cli.smoke.spec.ts`，
  没有 `dist/node.mjs` 时跳过。
