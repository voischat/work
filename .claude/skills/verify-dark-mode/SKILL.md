---
name: verify-dark-mode
description: Prove dark-mode coverage on the Weila Work console — every major route and the member edit modal render correctly in BOTH light and dark, the --ui-* tokens actually flip at :root, and nothing overflows at the 390x844 mobile footprint — by driving the real logged-in UI with ego-browser and pinning localStorage.theme per theme (never OS state). Complement to apps/website's dark:check static gate: that one catches code, this one catches paint. Use after touching tokens.css, any component styles, unocss shortcuts, or packages/ui component colors.
---

# 验证暗色模式覆盖

静态门禁 `dark:check` 只能看见代码（token 配对、硬编码色预算、Chrome 70 拒用语法），看不见渲染。本技能补上渲染这一半：用真实登录的 QA 账号驱动真实控制台，逐路由逐主题断言 `<html>` class、`:root` 上的 token 真实翻转、390x844 移动端足迹下无横向溢出，并把两种主题的截图留给肉眼复核，再打开一个代表性弹窗确认暗色下的涂装。

## 前置条件

- `source ~/.voischat/env.sh`（提供 `WEILA_QA_ACCOUNT` / `WEILA_QA_PASSWORD`；QA 企业是旗舰版，所有路由都不被 VIP 门禁弹开）。
- ego-browser CLI（见 ego-browser 技能的安装说明）。
- 一台 dev server。主题断言不依赖后端，`dev:prod` 即可：

```bash
pnpm dev:prod --port 5199 --strictPort
```

等日志出现 `Local:` 行再运行脚本。5199 被占用时换一个空闲端口，把 base URL 一并传给脚本；e2e 套件常驻 5199 时尤其要错开。不要动别人的进程，只管自己的端口。

## 运行时门禁

```bash
.claude/skills/verify-dark-mode/verify-dark-mode.sh https://localhost:5199
```

脚本包装 `scripts/verify.ts`（`globalThis.CFG` 引导经 stdin 进入 `ego-browser nodejs`，同 verify-vip-edition-flags）。全程 390x844 移动模拟（`Emulation.setDeviceMetricsOverride`），以 `driver.ensureLogin`（../lib/ego-driver.ts）登录后走完全部路由。证据落在 `OUT`（默认 `/tmp/weila-dark-verify`）：`.e2e-shots/` 逐路由逐主题截图 + `assertions.log` + `run.log`，退出码 0 才算通过。

路由表（9 条，主题取 light → dark 各一遍）：

| hash 路由 | 覆盖面 |
| --- | --- |
| `#/home` | 企业信息 + 工作台首页 |
| `#/contact` | 联系人二级菜单壳 |
| `#/contact/member` | 成员管理实体页（表格卡片、操作按钮，弹窗所在页） |
| `#/workbench` | 工作台首页 |
| `#/workbench/message` | 消息列表 |
| `#/workbench/simcard` | SIM 卡管理 |
| `#/workbench/realtime-location` | 实时位置（地图画布） |
| `#/workbench/user-track` | 用户轨迹（地图画布） |
| `#/workbench/application` | 应用管理 |

每路由 × 主题断言五件事：

1. `document.documentElement` 的 class 与主题一致（暗色有 `dark`，亮色没有）。
2. `getComputedStyle` 在 `:root` 上读出的 `--ui-color-bg-1` 在两主题间不同且非空（亮 `#fff` ↔ 暗 `#17171a`），证明 token 真的翻了，不是 CSS 没加载。
3. 390x844 下 `document.documentElement.scrollWidth <= innerWidth`，无横向溢出。
4. **离题表面扫描为 0**：暗色下不允许出现亮背景/亮边框（亮度阈值 150/120），亮色下不允许近黑表面（阈值 60）。已接受常量直接豁免：AMap 画布与 `.map-type-switcher`（瓦片对比色）、`.ui-tooltip`（双主题深色）、媒体元素。这条就是为「reset 默认 `#e5e7eb` 边框在暗色下发白」这类回归设的（修复见 tokens.css 的 `--un-default-border-color`）。
5. 双主题各截图一张进 `.e2e-shots/`，供肉眼比对（地图像素、表格卡片、状态色）。

最后在暗色下打开成员编辑弹窗：点第一张卡片操作区里**可见**的 `编辑` 按钮，断言弹窗按 paint 可见（`.ui-modal` 是 `position: fixed`，`offsetParent` 恒为 null，必须用 display/visibility/rect 判断）且其背景不再是 `rgb(255, 255, 255)`（QA 实测暗色为 `rgb(42, 42, 43)`，即 `--ui-color-bg-3`），截图 `member-edit-modal-dark.png`。结尾输出 `MATRIX <路由> light= dark= flip=` 汇总表与 `RESULT failures=N`。

## 静态门禁

```bash
cd apps/website && node scripts/check-dark-theme.ts   # 即 pnpm dark:check
```

CI 里是 `turbo run dark:check --filter=weila-work-web`。它做三件事：

- **Token 配对**：`tokens.css` 里每个颜色 token 必须同时出现在 `:root` 与 `html.dark`（字体、圆角、z-index 等非颜色 token 豁免），且两块都声明 `color-scheme`。
- **硬编码色预算**：`apps/website/scripts/dark-theme-budget.json` 按文件封顶 hex/rgb()/命名色/UnoCSS 色工具类。新增违约直接红；修掉之后**必须把旧条目缩下去**——实际数低于预算或文件消失同样红（`budget is stale, shrink it`），预算只进不退的残渣会掩盖回归。新增豁免走 `--seed` 重写预算，且要在提交信息里写清理由。
- **Chrome 70 拒用**：暗色实现里出现 `light-dark()` 或 `:has()` 直接红（WebView 底线不支持）。

## 已接受的残留（勿报假阳性）

预算里的条目都是评审过的残留，提交历史里带理由；运行时看到它们**不代表暗色坏了**：

- 地图画布上的颜色（MapPicker / MapTypeSwitcher / useRealtimeMapInteraction 等）：地图瓦片对比度需要固定色，不随主题翻。
- 标签语气色名（CertificationTag / UiTag）：`tone` 传的是语义名字符串，不是涂装。
- 双主题保持深色的遮罩层（overlay 快捷方式、`mobile.vue` 的移动端落地页）。
- `MemberTable`、`workbench-simcard`、`workbench-message` 里的少量图标底色/边框硬编码，亮暗两版都可读。

## 何时运行

动过 `apps/website/src/styles/tokens.css`、任何组件样式、`unocss/shortcuts/*` 或 `packages/ui` 组件颜色之后跑；改动落到用户可见的配色时，静态门禁 + 本技能各跑一遍才算闭环。

## 坑

- 主题钉死靠 `localStorage.theme = 'light' | 'dark'` + reload。`modules/theme.ts` 的 `useLocalStorage` 只监听跨标签页 storage 事件，直接写 localStorage 不会翻 class，必须 reload；不要用页面上的切换按钮（它按 `override ?? system` 归一化，可能写回 null）。脚本每次 reload 前都显式写 key，所以 ego profile 里遗留的主题状态会被纠正，不依赖 OS 偏好。
- 成员操作按钮有两套（`MemberRowActions.vue`）：桌面版按钮组在移动宽度下被 CSS 藏起来但仍占 DOM 第一位，`page.click` 的首个匹配是隐藏那个（零尺寸框点不了，evaluate 的 `.click()` 也不开弹窗）。必须按 `getClientRects().length > 0` 挑**可见**的那个。成员列表数据晚于首屏到达，先 `waitForFunction` 等 `.data-table-card-actions` 出现再点。
- `text()="编辑"` 匹配不到任何节点：UiButton 模板缩进让文本节点带空白；DOM 层比较一律 `.trim()`。
- 成员列表为空（新企业、被清理的测试数据）时弹窗检查会红——先确认列表有卡片再下结论。
- ego TaskSpace 共享同一 profile 的 localStorage：主题、登录态都会跨运行遗留。ensureLogin 只管身份，主题由脚本显式写回；单独手跑 page.evaluate 实验时记得清理。
- 跑之前确认 `git rev-list --count HEAD..origin/main` 为 0（与 verify-vip-edition-flags 同一条军规）：陈旧工作树上的红不一定是真红。
- dev server 只测工作树（HMR 生效）；验证一次已发布的构建请另走 verify-chrome70-compat 的 preview 通道，本技能不替代它。

## 清理

成功时脚本自己 `taskSpace.finish({ keep: [] })`；失败会留下 space id，用 `taskSpace(<id>).finish({ keep: [] })` 收尾。自己启动的 dev server 按端口杀（`lsof -ti :<port> | xargs kill`），永远不要按进程名杀——别人可能同时在这个仓库里跑自己的 server。
