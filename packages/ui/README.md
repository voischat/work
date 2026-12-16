# @vois/weila-sdk-ui

集成了 Weila SDK 的 Vue 3 组件库与 headless 行为库。

视觉层在主入口（`WlChatPanel` 等组件）；行为与状态在 `./parts` 子路径，供自建 UI 的消费方组合。约定：console（apps/website）与设备端聊天页（app-webview-next）各自构建 UI，视觉不进本包。

## 安装

从 GitHub Release 下载 `vois-weila-sdk-ui-X.Y.Z.tgz` 后安装，并把对应的 `@vois/weila-sdk-core` tarball 一起安装：

```bash
pnpm add ./vois-weila-sdk-core-2.0.1.tgz ./vois-weila-sdk-ui-0.0.3.tgz
```

## 构建工具

使用 [tsdown](https://tsdown.dev/) 构建，配合 [unplugin-vue](https://github.com/unplugin/unplugin-vue) 编译 `.vue` 单文件组件，通过 [rolldown-plugin-dts](https://github.com/sxzz/rolldown-plugin-dts)（`vue: true`）+ `vue-tsc` 生成类型声明。

## 命令

```bash
# 构建
pnpm --filter @vois/weila-sdk-ui run build

# 监听模式（开发）
pnpm --filter @vois/weila-sdk-ui run dev

# 类型检查
pnpm --filter @vois/weila-sdk-ui run typecheck
```

## 输出

构建产物位于 `dist/`：

| 文件          | 说明                         |
| ------------- | ---------------------------- |
| `index.js`    | ESM 格式                     |
| `index.cjs`   | CJS 格式                     |
| `index.css`   | 提取的样式                   |
| `index.d.ts`  | ESM 类型声明                 |
| `index.d.cts` | CJS 类型声明                 |
| `i18n.js`     | `createWeilaUi` 等 i18n 入口 |
| `i18n.d.ts`   | i18n 入口的类型声明          |
| `parts/`      | headless parts 入口          |

## 使用方式

```vue
<script setup lang="ts">
import { WlStatusIndicator } from '@vois/weila-sdk-ui'
import '@vois/weila-sdk-ui/index.css'
</script>

<template>
  <WlStatusIndicator status="connected" />
</template>
```

## Headless parts

只 import `./parts` 的消费方不会把组件与样式打进 bundle：

```ts
import {
  useWeilaChatSessions,
  useWeilaMessageHistory,
  useWeilaChatSend,
  useWeilaPtt,
} from '@vois/weila-sdk-ui/parts'
```

聊天域的 parts（契约见 `docs/headless-parts.md`）：

| 导出                        | 职责                                                       |
| --------------------------- | ---------------------------------------------------------- |
| `useWeilaChatSessions`      | 会话列表（时间排序、事件订阅、profile 回写、invalid 标记） |
| `useWeilaMessageHistory`    | 消息历史（分页、实时合并、撤回、发送者解析）               |
| `useWeilaActiveSession`     | 活跃会话同步与 invalid 门槛                                |
| `useWeilaSessionCrud`       | 会话删除编排                                               |
| `useWeilaPtt`               | 对讲状态机（start/stop/toggle）                            |
| `useWeilaAudioPlayback`     | 音频播放、进度轮询、实时 PTT 播报                          |
| `useWeilaChatSend`          | 五种发送（文本/位置/图片/文件/视频）与发送门槛             |
| `useWeilaMessageListScroll` | 消息列表滚动（贴底、锚位保持、load-more）                  |
| `resolveMessageSenderInfos` | 发送者信息合成（纯函数）                                   |

`useWeilaChatSessions` / `useWeilaMessageHistory` 是 `useSessions` / `useMessageHistory` 的同名别名（同一函数引用），主入口的原名导出保留。parts 不注册 i18n context，需要文案的展示层由消费方用 `./i18n` 的 `translateWeilaUi` 自行组装。

## 多语言配置

组件库默认使用 `zh-CN`，即使没有安装插件也能正常显示中文。宿主应用可以通过插件设置语言；只需要 i18n 时从 `@vois/weila-sdk-ui/i18n` 导入，避免把整套组件拉进入口包：

```ts
import { createApp } from 'vue'
import { createWeilaUi } from '@vois/weila-sdk-ui/i18n'
import App from './App.vue'

createApp(App)
  .use(createWeilaUi({ locale: 'en' }))
  .mount('#app')
```
