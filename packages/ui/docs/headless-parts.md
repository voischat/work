# Headless parts：聊天域切片（Lane W1）

`@vois/weila-sdk-ui` 从成品组件库转为两层：行为/状态在 `./parts`（headless），视觉归消费方。`./parts` 之外的既有导出（`./`、`./i18n`、`./index.css`）不变。首个切片是聊天域；远期消费方是本仓库 console（apps/website）与 app-webview-next 的设备聊天页，两者各自构建 UI。

## 决策

- **形态**：parts 是 Vue 原生 composable 与纯函数，不引入 `@ui-sdk`。work 仓库 pin `@ui-sdk` beta.20、webview 仓库 pin beta.13，双 core 副本破坏 popover 锚定（vercel-labs/ui#932）；聊天行为不需要 `@ui-sdk` 原语。
- **命名**：全部 `useWeilaXxx` / 描述性函数名，平铺导出，无嵌套命名空间。
- **导出**：单一子路径 `./parts`。tsdown 新增 entry `src/parts/index.ts`，产出 `dist/parts.js|.cjs|d.ts`。`./parts` 只导出 composable、纯函数与其类型，不引用任何 SFC 与样式，因此只 import `./parts` 的消费方不会把组件库打进 bundle。
- **既有 composable 升格**：`useWeilaChatSessions` = `useSessions`、`useWeilaMessageHistory` = `useMessageHistory`，同一函数引用的别名（非包装）。`./` 原名导出保留，潜在外部消费者零破坏。
- **i18n**：parts 不直接消费 i18n context。需要文案的展示层留在 WlChatPanel 薄壳或消费方。

## 输入约定

- `getCore` 一律是 `() => Core | null` 取值函数，part 内部 `watch(getCore, ..., { immediate: true })` 处理 core 就绪与替换，替换时对旧 core 解绑（沿用 `useSessions` 的模式）。
- 标量输入一律 getter 函数；模板 ref（如滚动容器）例外，直接传 Ref。
- core 类型收窄为 `Pick<WeilaCore, ...>`，只声明该 part 用到的方法（沿用 `useMessageHistory` 的 `MessageHistoryCore`）。
- 事件注册归 part 所有：一个 part 自己注册、自己清理。最终全面板只有 3 处 `weila_onEvent`（useSessions、useMessageHistory、useWeilaAudioPlayback），与重构前一致。
- 测试三层沿用 TESTING.md：本切片全部是 `*.behavior.spec.ts`，fake 只允许出现在 core 与 DOM/时钟这类外部边界。

## Parts 契约

### useWeilaChatSessions

`useSessions` 的别名，签名不变：`(getCore, batchResolveProfiles?) => { sessions, personalSessions, groupSessions, loading, error, invalidSessionKeys, refresh, refreshSilently }`。行为见 `src/composables/useSessions.ts`。

补一份行为测试 `src/composables/useSessions.behavior.spec.ts`（此前无覆盖，升格为公共契约后必须钉住）：六类事件订阅 → 首次拉取/200ms 防抖静默刷新；realtime PTT 事件数据跳过；profile 批量回写与 invalid 标记；60s TTL 内不重复解析；core 替换时旧 core 解绑；输出按 `latestUpdate` 降序。

### useWeilaMessageHistory

`useMessageHistory` 的别名，签名不变。把 `UseMessageHistoryOptions` 接口加上 `export`（纯类型导出，无行为变化）。已有 `useMessageHistory.behavior.spec.ts` 覆盖，不新增。

### useWeilaActiveSession（src/parts/useWeilaActiveSession.ts）

活跃会话同步与 invalid 门槛。

- 输入：`{ getCore: () => Pick<WeilaCore, 'weila_setActiveSession' | 'weila_clearActiveSession'> | null, getSession: () => Pick<WL_IDbSession, 'sessionId' | 'sessionType'> | null | undefined, invalid: () => boolean }`。
- 行为（移植 WlChatPanel.vue 254-276）：watch `[core, sessionId, sessionType, invalid]`（immediate）：core 为空不动；无 session 或 invalid → `weila_clearActiveSession()`；否则 `weila_setActiveSession(session.sessionId, session.sessionType).catch(console.error)`。源实现里的 `sessionType === undefined` 分支按类型不可达（`WL_IDbSession['sessionType']` 必填），已删除。
- 清理：`onScopeDispose(() => getCore()?.weila_clearActiveSession())`。原组件在 `onBeforeUnmount` 清理，composable 用 scope dispose 等价覆盖组件卸载与测试里的 `scope.stop()`。
- 无事件订阅。

### useWeilaSessionCrud（src/parts/useWeilaSessionCrud.ts）

会话删除编排。

- 输入：`{ getCore: () => Pick<WeilaCore, 'weila_deleteSession'> | null, refreshSessions?: () => unknown, onDeleted?: (session: WL_IDbSession) => void }`。
- 输出：`{ deletingSessionKey: Ref<string>, deleteSession(session): Promise<boolean> }`。
- 行为（移植 WlChatPanel.vue 364-390）：无 core 或已有删除在途 → `false`；key 格式 `${sessionId}-${sessionType}`（SessionList 匹配同款）；成功路径先回调 `onDeleted(session)`（薄壳在此清空选中态），再 `await refreshSessions?.()`，返回 `true`；异常 `console.error` 后返回 `false`；finally 清空 key。refresh 在 deleteSession 的 promise 内完成，保证 defineExpose 的调用方拿到刷新后的状态。
- 无事件订阅。

### useWeilaPtt（src/parts/useWeilaPtt.ts）

PTT 对讲状态机。

- 输入：`{ getCore: () => Pick<WeilaCore, 'weila_requestTalk' | 'weila_releaseTalk'> | null, getSession: () => WL_IDbSession | null | undefined, beforeStart?: () => boolean | Promise<boolean>, onError?: (payload: { session: WL_IDbSession; error?: unknown }) => void }`。
- 输出：`{ status: Ref<'idle' | 'recording' | 'processing'>, start(): Promise<void>, stop(): Promise<void>, toggle(): Promise<void> }`。
- start（移植 WlChatPanel.vue 537-560）：无 core 或无 session → `console.warn` 后返回；`beforeStart` 为 false → 直接返回，状态不动；`toRaw(session)`；`status='processing'`；`await weila_requestTalk(id, type)`；成功 → `'recording'`，失败 → `'idle'` 且当 `pttStopping` 为 false 时回调 `onError({ session })`；抛错 → `'idle'` + `onError({ session, error })` + `console.error`。
- stop（移植 562-576）：无 core 或 `status==='idle'` → 返回；`pttStopping=true`、`status='processing'`；`await weila_releaseTalk()`（异常只 `console.error`）；finally 恢复 `'idle'`、`pttStopping=false`。
- `toggle()`：`status==='idle' ? start() : stop()`，对应 WlPttButton 的点击状态机（disabled 判断留在 UI）。
- `pttStopping` 是内部标志，防“停止在途时 start 失败误报 onError”。两字段编码与源一致，不强行造状态机。
- 无事件订阅。

### useWeilaAudioPlayback（src/parts/useWeilaAudioPlayback.ts）

单条音频播放 + 实时 PTT 播报状态。

- 输入：`{ getCore: () => Pick<WeilaCore, 'weila_onEvent' | 'weila_offEvent' | 'weila_playSingle' | 'weila_stopSingle' | 'weila_pauseSingle' | 'weila_resumeSingle' | 'weila_getSinglePlayProgress'> | null, onRealtimePttFinished?: () => unknown }`。
- 输出：`{ playingAudioId: Ref<string | null>, pausedAudioId: Ref<string | null>, playProgressMs: Ref<number | null>, realtimePttMessage: Ref<WL_IDbMsgData | null>, realtimePttPlaying: Ref<boolean>, play(msg): Promise<void>, pause(msg): void, isRealtimePttMessage(msg?): boolean }`。
- 事件：watch(getCore) 注册 `WL_EXT_PTT_PLAY_IND` 处理器，替换旧 core 时解绑（这一处订阅从 WlChatPanel 迁入）。
- play（移植 WlChatPanel.vue 278-302）：非 AUDIO 类型直接返回；`pausedAudioId === msg.combo_id` → 清 paused + `weila_resumeSingle()` 返回；否则 `toRaw(msg)` → `await weila_stopSingle()` → `await weila_playSingle(raw)`；若 raw 带 `audioData`，把 `{ ...raw.audioData }` 写回响应式 `msg.audioData`（保真：气泡依赖这份回写）；`played === false` → 不置 playing；成功置 `playingAudioId = msg.combo_id`；异常 `console.error` 不外抛。
- pause（移植 304-309）：仅当 `playingAudioId === msg.combo_id` 时置 paused 并 `weila_pauseSingle()`。
- 进度轮询（移植 311-339）：watch playingAudioId；有值 → `playProgressMs=0` 并 250ms `setInterval` 拉 `weila_getSinglePlayProgress()`（失败吞掉）；无值 → 清 null；watch cleanup 与 `onScopeDispose` 双保险清 interval。
- 播报（移植 202-252）：`indData.source === PTT_AUDIO_SRC_STREAM && msgData` → 记 `realtimePttMessage`、`combo_id` 入内部集合、`realtimePttPlaying = state !== PTT_AUDIO_PLAYING_END`；`state === PTT_AUDIO_PLAYING_END`（任何 source）→ 清 playing/paused/progress，并异步执行收尾：`completed = realtimePttMessage?.combo_id`；`realtimePttPlaying=false`；若有 realtime 消息则 `await onRealtimePttFinished?.()`；从集合删 `completed`；`completed` 缺失或当前 realtime 消息仍是它 → `realtimePttMessage=null`。收尾路径不阻塞事件回调（fire-and-forget）。
- `isRealtimePttMessage(msg)`：`msg && (PTT 类型 || (AUDIO 类型 && msg.pttData) || 集合含 msg.combo_id)`。薄壳把它接进 `useMessageHistory` 的 `shouldAppendMessage: (msg) => !isRealtimePttMessage(msg)`，保持“实时播报期间不入列表，结束后 loadMore(0) 补拉”的现状。

### useWeilaChatSend（src/parts/useWeilaChatSend.ts）

五种发送编排 + 发送门槛。

- 输入：`{ getCore: () => Pick<WeilaCore, 'weila_sendTextMsg' | 'weila_sendPosition' | 'weila_sendImage' | 'weila_sendFile' | 'weila_sendVideo'> | null, getSession: () => WL_IDbSession | null | undefined, beforeSend?: (session: WL_IDbSession) => boolean | Promise<boolean>, onBlocked?: () => void, onSent?: () => void }`。
- 输出：`{ checkSendAllowed(): Promise<boolean>, sendText(text): Promise<'sent' | 'failed'>, sendLocation(location): Promise<boolean>, sendImage(file): Promise<void>, sendFile(file): Promise<void>, sendVideo(file): Promise<void> }`。
- checkSendAllowed（移植 WlChatPanel.vue 423-428）：无 session 或未配 `beforeSend` → `true`；否则以其结果为准，被拒时回调 `onBlocked`。
- 五个方法各自内置门槛（被拒 → 不发送、不回调 onSent）：
  - `sendText`：无 core/session → `'failed'`；发送成功 → `'sent'`，异常 `console.error` 不外抛 → `'failed'`。**不内置门槛**：薄壳（与 headless 消费方）需要“过门槛之后、发送之前”清空 composer 输入框，必须自己先调 `checkSendAllowed()`；sendText 内置门槛会导致 beforeEach 双调用或清空时机漂移。
  - `sendLocation`：无 core/session → `false`；过门槛 → `normalizeLocation`（规则见下）→ `weila_sendPosition` → `onSent` → 返回 API 布尔；异常 `console.error` → `false`。语义与 defineExpose 的现状逐位一致（blocked/无 session/异常都 `false`）。
  - `sendImage` / `sendFile` / `sendVideo`：无 core/session → 返回；过门槛 → `weila_sendXxx(id, type, file.name, file)` → `onSent`；异常 `console.error`。原实现用 `props.core?.` 可选链（core 为空时仍触发滚动），该路径实际不可达（composer 只在有 session 时渲染）；part 改为显式判空直接返回，契约记录此差异。
- `onSent` 由薄壳接 `() => nextTick(() => wlMsgListRef.value?.scrollToBottom())`，滚动归属 UI。
- `normalizeLocation` 为 part 内私有纯函数（移植 406-421）：`locationType` 默认 `'gcj02'`；`name` 缺省回退 `title`；`address` 缺省空串；`mapUrl` 仅保留图片扩展名（apng/avif/gif/jpe?g/png/webp）或高德/Google staticmap URL，否则空串。
- 无事件订阅。

### useWeilaMessageListScroll（src/parts/useWeilaMessageListScroll.ts）

消息列表滚动行为。宿主是 `WlMsgList`（重构后内部改用它），也是 headless 消费方自建列表的入口。

- 输入：`{ container: Ref<HTMLElement | null>, messages: () => readonly WL_IDbMsgData[], hasMore: () => boolean, loading: () => boolean, warning: () => string | undefined, onLoadMore: () => void }`。
- 输出：`{ showScrollButton: Ref<boolean>, hasLoadedMessages: Ref<boolean>, onScroll(): void, requestLoadMore(): void, scrollToBottom(behavior?): void, resetScrollState(): void }`。
- 行为（整体移植 WlMsgList.vue 27-28、212-317，逐条保真）：
  - `scrollToBottom`：`container.scrollTo({ top: scrollHeight, behavior })`，默认 `'smooth'`。
  - 首屏贴底：messages 非空且未加载过 → `hasLoadedMessages=true`，nextTick 后 `scrollToBottom('instant')`。
  - 新消息贴底：末条 combo_id 变化且已在底部（滚动按钮未显）→ nextTick 后 `scrollToBottom()`。
  - load-more：`scrollTop <= 80` 且 `hasMore && !loading && !emitPending` → 记录当前首行 `data-msg-id`，置 `emitPending`，回调 `onLoadMore`，nextTick 释放。滚动按钮显隐阈值：距底 >100 显示。
  - 锚位保持：messages/warning/loading 变化前（flush pre）记录首行偏移，渲染后（flush post）按差值补偿 `scrollTop`。
  - loading 下降沿：若请求页后首行 id 变了（有增长）→ nextTick 后再试 `onLoadMore`；没变则等下一次滚动事件。
- `WlMsgList` 重构为内部组合该 part：容器 ref 与 `@scroll` 换成 part 绑定，`load-more` 事件由 `onLoadMore` 转发，`defineExpose({ scrollToBottom, resetScrollState })` 委托给 part。props/emits/DOM/expose 对外零变化，现有 `WlMsgList.behavior.spec.ts` 保持全绿。

### resolveMessageSenderInfos（src/parts/senderInfos.ts，纯函数）

消息发送者信息合成。

- 输入：`{ senderInfos: ReadonlyMap<number, WL_IDbUserInfo>, loginUser: WL_IDbUserInfo | null | undefined, session: Pick<WL_IDbSession, 'sessionId' | 'sessionType' | 'sessionName' | 'sessionAvatar'> | null | undefined }`。
- 输出：新的 `Map<number, WL_IDbUserInfo>`（移植 WlChatPanel.vue 146-179）：先拷贝 `senderInfos`；`loginUser?.userId` 且未收录 → 收录；无 session → 返回；session 为个人会话（`isIndividualSessionType`）→ `Number(session.sessionId)` 有限且未收录时合成用户（`weilaNum: sessionId`、`nick: sessionName || sessionId`、`avatar: sessionAvatar || ''`，其余零值字段与现状一致）；群组/企业会话不动。
- 薄壳以 computed 调用；headless 消费方同样自己包响应式。

## WlChatPanel 薄壳组合（P2）

对外 props/emits/slots/expose/根节点前两层 DOM 全部不变。script 重写为：

- `useWeilaChatSessions(() => props.core, () => props.batchResolveSessionProfiles)` → 会话列表数据、`invalidSessionKeys`、`invalid-sessions-change` emit（watchEffect 保持 flush post）。`batchResolveProfiles` 选项收 getter，每次解析时读取，迟到/切换的 prop 即时生效。
- `selectedSession` / `selectedSessionKey` / `isSelectedSessionInvalid` 计算属性留在壳（选中态是 v-model props 的派生）。
- `useWeilaMessageHistory(() => props.core, () => selectedSession ?? undefined, { shouldAppendMessage: (msg) => !playback.isRealtimePttMessage(msg) })`。
- `useWeilaAudioPlayback({ getCore: () => props.core, onRealtimePttFinished: async () => { await loadMore(0); await refreshSessionsSilently() } })`。
- `useWeilaChatSend({ getCore: () => props.core, getSession: () => selectedSession.value ?? null, beforeSend: () => props.beforeSend, onBlocked: () => emit('send-blocked'), onSent: () => nextTick(() => wlMsgListRef.value?.scrollToBottom()) })`。`beforeSend` 选项收 getter；文本发送由壳先调 `send.checkSendAllowed()` 再清空输入、调 `send.sendText(text)`。
- `useWeilaPtt({ getCore: () => props.core, getSession: () => selectedSession.value ?? null, beforeStart: () => send.checkSendAllowed(), onError: (p) => emit('ptt-error', p) })`。
- `useWeilaActiveSession({ getCore: () => props.core, getSession: () => selectedSession.value, invalid: () => isSelectedSessionInvalid.value })`。
- `useWeilaSessionCrud({ getCore: () => props.core, refreshSessions, onDeleted: (s) => { if (selectedSession.value?.sessionId === s.sessionId && selectedSession.value?.sessionType === s.sessionType) { emit('update:selectedSessionId', ''); emit('update:selectedSessionType', undefined) } } })`。
- `useWeilaMessageListScroll` 由 `WlMsgList` 内部组合，壳不经手。
- 壳内保留：`messageInput` 与 composer 事件胶水、`realtimePttTitle` 计算属性（需要 t 与 sessions）、`resolveMessageSenderInfos` 的 computed 包装、图片/视频预览状态、`normalizeLocation` 无壳内副本、`defineExpose({ deleteSession, sendLocation })` 直通两个 part。

事件订阅清点（重构前后都是 3 处 `weila_onEvent`）：useSessions、useMessageHistory、useWeilaAudioPlayback。

## 兼容红线

- WlChatPanel 对外 props/emits/slots/expose/首两层 DOM 顺序零变化；workbench-message.vue 与 playground 零 diff。
- `./` 与 `./i18n` 导出面零变化；既有 styled 组件不删不改对外行为。
- 不动 `@ui-sdk` 依赖；不做消费方改造；不重构气泡/emoji/previews。
- `dark:check` 继续绿（parts 无样式，天然满足）。

## 行为保真的已记录偏差

- 每个 part 方法入口一次性读取 `getCore()` / `getSession()` 并贯穿使用；源实现在个别路径（send、gate 之后）会重读响应式状态。可观察差异只出现在 `beforeSend`/`requestTalk` 的 await 窗口内会话被替换的竞态。有意为之：发送目标与门槛检查的会话对象保持一致。
- `useWeilaAudioPlayback` 的 null-core 路径保留源的可选链语义：`play` 仍回写 `audioData` 并置 `playingAudioId`，`pause` 仍置 paused，均不调用 core。面板内不可达，headless 下可达。
- `useWeilaChatSend.sendText` 不做 trim，发送收到的文本原样交给 `weila_sendTextMsg`；输入框的 trim 与清空是薄壳的 composer 状态逻辑。

## describeSession（src/parts/describeSession.ts，纯函数）

会话展示信息合成（从 SessionListItem 抽出，组件改为组合本函数）。

- 输入：`{ session: Pick<WL_IDbSession, 'sessionType' | 'lastMsgData'>, t: WeilaUiTranslate }`。
- 输出：`{ typeName, preview, isIndividual, isGroup }`。typeName 走 `WL_IDbSessionType` 枚举常量的标签表（个人/群组/服务/企业个人/企业群组/企业临时群组，未知类型空串）；preview 按末条消息 msgType 映射（文本原文、六类媒体/对讲标签、file 拼文件名、service payload 二级映射），无消息或未知类型回退 typeName。
- 纯函数无响应式；消费方自己包 computed。

## 本切片不做（记录待办）

- WlPttButton 组件本体不重构；其点击状态机由 `useWeilaPtt.toggle()` 覆盖给 headless 消费方。
