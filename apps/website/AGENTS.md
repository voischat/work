# Weila Work Web Console

Vue 3 + TS 企业管理台（`apps/website`）。企业通讯：通讯录、消息、设备、组织架构。

## Tech

- **UI**: 自研 `src/components/ui/Ui*` + `src/styles/tokens.css`；UnoCSS 66.1、Less、Iconify (Carbon/Ph)
- **HTTP**: `@wl/network` client (`.fetch` is ofetch, `.request` is axios). Reads go through `useWeilaFetch` or `fetchWeilaQuery`/`fetchWeilaV1Query`, writes through `useWeilaMutation`, uploads through `utils/upload.ts`; do not call `v2.fetch` raw outside the documented exceptions (auth refresh, CDN blob download, the simcard renewal state machine). Org mutations invalidate with `invalidateOrgData(qc)` so member/dept/group caches and counters move together.
- **Router**: Vue Router 5 + auto-routing (`vue-router/vite`) + layouts (`vite-plugin-vue-layouts-next`)
- **State**: Pinia
- **Forms**: Valibot
- **Maps**: Vue AMap (Gaode)
- **Query**: TanStack Vue Query
- **i18n**: Vue i18n

## UI components

控制台 UI 全部使用 `src/components/ui` 下的 `Ui*` 组件和 `src/styles/tokens.css` 的 `--ui-*` 令牌。Arco Design Vue 已于 2026-11-29 完全移除，不要重新引入 Arco，也不要新增 `.arco-*` 选择器。

- 规格来源：Arco 运行时计算样式已固化进 tokens 和 UnoCSS shortcuts（32px 控件、2px 圆角、`#165DFF` 主色、Modal 垂直居中、水平表单标签列 100px）。
- 桌面端按 1440×900 逐页和逐弹窗截图；不追 1px 或动画时长完全一致，布局位移和横向溢出不可接受。
- API 使用自有命名（`variant`/`intent`/`clearable`/`htmlType`/`maxlength`/`showWordLimit`），不要把 Arco 的 props 原样搬回新组件。
- Ui 组件不使用 scoped 样式；调用方需要覆盖的布局属性不要写进组件基础 shortcut，交给调用点的 utility。
- Vue scoped CSS 的 `:slotted()` 里不要用兄弟组合器（如 `:slotted(* + *)`），它会编译成非法选择器并在 lightningcss 压缩时失败；用 `:slotted(*:first-child)` 反向覆盖。
- 行为层使用 Vercel UI SDK（`@ui-sdk/vue` + `@ui-sdk/core`，beta）：Button、Modal、Select、Toast、Popconfirm、Tabs、Switch、Checkbox、Radio、Dropdown、Tooltip、Popover、DatePicker、Input、FormItem、Upload、Resizable、Avatar、Carousel、AutoComplete、ImagePreview、Menu、SubMenu、Collapsible 已由 SDK parts/behaviors 驱动，外观仍由 `Ui*` + tokens 控制。改这些组件前读 `apps/website/node_modules/@ui-sdk/vue/docs/llms.txt` 和对应组件文档。
- 弹层统一用 SDK parts：`UiPopover`（Popover）、`UiDropdown`（Menu）、`UiTooltip`（Tooltip）；`UiTrigger`/`usePopup` 已删除。触发器用 scoped slot 接收 `{ props }` 并绑定到原生 button 或组件，不要把 SDK Trigger 再包一层 button。
- `UiDropdown` 的内容项是 `UiDoption` → SDK `MenuItem`；`hideOnSelect` 映射到 `closeOnSelect`。Popover 内容的自有背景/边框由调用点的 class 提供。
- SDK 组件根可能是 fragment（Switch/Checkbox/Radio），所以 Ui 样式全部走全局 shortcut，依赖唯一 `ui-*` 类名，不依赖父组件 scoped `data-v`。
- `UiDatePicker` 用 SDK DatePicker/Calendar；`CalendarDay` 渲染的是 `<td>`，样式写在 cell 和内部 label 上，不要按 button 写。`disabledDate` 会转成 SDK 的 ISO `unavailable` 谓词。
- `UiInput` 用 SDK InputGroup/Input/InputClear；`InputClear` 的 `value-change` reason `clear-press` 驱动原有 `clear` 事件。`UiFormItem` 用 Field/FieldLabel/FieldError，UiForm 仍负责规则校验。
- `UiUpload` 用 SDK FileInput/FileInputTrigger，`customRequest` 语义不变；触发器根是 SDK fragment，样式保持 unscoped。
- 消息页用 SDK Resizable 组替代 `UiResizeBox`；layout 是受控百分比，`min-size`/`max-size` 要写 `"320px"` 字符串，数字会被当成百分比。
- 侧栏 `UiMenu`/`UiMenuItem`/`UiSubMenu` 用 SDK Tree/TreeItem/TreeGroup；Tree 是 inline 导航树，SubMenu 的展开由 Tree 管。TreeGroup 需要 keep-mounted，current/expanded 才能识别隐藏子项。
- `UiImagePreview` 用 SDK Dialog，图片预览进入 top layer。
- `UiAutoComplete` 用 SDK Autocomplete，并按可见数据本地过滤，避免空列表弹层。
- `UiCarousel` 用 SDK Carousel 的滑动/自动播放；`UiAvatar` 用 Avatar 的加载/fallback 状态。
- `tokens.css` 顶部声明 `@layer ui-sdk`，并提供 `[data-slot][hidden]` 规则；不要 import `@ui-sdk/core/web.css` 的默认视觉。
- `UiPopconfirm` 的默认 slot 是触发器按钮文字；触发器按钮属性用 `trigger-*` props，不要再在里面嵌套一个 `UiButton`。
- `pnpm arco:usage --gate` 必须保持 0；新增 UI 只在 `src/components/ui` 下写 `Ui*` 组件。


从仓库根运行：

| Command | What |
|---------|------|
| `pnpm dev:prod` | 启动 dev server（production profile） |
| `pnpm dev` | 启动 dev server |
| `pnpm build:web` | 生产构建 |
| `pnpm build:staging` | staging 构建 |
| `pnpm lint:web` | ESLint（只覆盖 apps/website） |
| `pnpm run lint:fix` | ESLint + fix |
| `pnpm knip` | 未使用文件、导出、依赖（必须零发现） |
| `pnpm -C apps/website run typecheck` | TypeScript 检查 |
| `pnpm test` | Vitest |


## Mobile

- 断点：`< 768px` 为手机。默认布局隐藏侧栏，导航栏出现菜单按钮，`SideBar` 进入抽屉；DataTable 切换为两列卡片；`UiModal` 保持非全屏；表单标签上置、输入全宽；`UiSteps` 纵向；消息页单栏（会话列表/聊天二选一，带返回）；位置/群组设置面板以全屏覆盖层出现。
- 桌面端 `>= 768px` 保持结构和可读性；视觉验证看布局、间距和控件尺寸，不追逐像素 SSIM。
- 平板 768–1023 仍使用桌面壳与横向滚动表格，后续再扩到抽屉/卡片。
- 新组件必须在 `< 768px` 下可用：不要在 scoped 样式里写死宽度；表单、弹窗、表格按上述行为适配。安全区使用 `env(safe-area-inset-*)`。
- 手机列表卡片只展示可扫读字段；次要列用 `TableColumn.mobileHide` 隐藏，详情留在编辑弹窗。
- UnoCSS 的 `md:` 变体与同属性基础类冲突时可能被基础类覆盖（`hidden md:flex`、`flex-col md:flex-row` 都遇到过）。关键布局用显式 `@media (min-width: 768px)`，不要依赖工具类产出顺序。
- `router-guard` 不再按 UA 跳 `/mobile`；`/mobile` 仍是 App 下载页。
- 移动验证：ego-browser 设 `390×844`、`mobile: true`，逐页检查 `document.documentElement.scrollWidth <= innerWidth`，并走登录、表格筛选/编辑、抽屉导航、消息会话、文件/位置面板。
- 手机端有 `MobileTabBar` 三个主路由（主页/通讯录/工作台），它是布局 grid 的底行，不是 fixed 覆盖；`app-content` 高度自动减去 tabbar。通讯录、工作台 tab 进入 `/contact`、`/workbench` 根页，根页用 `SectionIndex` 两列卡片跳转子页面。
- 所有嵌套子路由的返回放在页面级 `UiPageHeader`，与通讯录子页一致；section 根页（`/home`、`/contact`、`/workbench`、`/message`）不放 back，不要在 Navbar 放 route back。
- 企业主页是 `/home`（`/` 只做 redirect），认证信息在 `/home/legal`，从企业详情的“认证”按钮进入；通讯录根页 `SectionIndex` 只有部门、群组、成员三个入口。
- 手机端 `UiModal` 不再是全屏：宽度 `100vw - 32px`、最大高度 `100dvh - 64px`、圆角居中；不要再改回 `100dvh`。`styles/main.css` 为 Chrome 70 提供 `vh` 回退覆盖，并用应用 z 令牌压过 SDK 在旧浏览器上的内联 `z-index`，防止遮罩盖住弹窗。弹窗底部操作按钮和 `ui-form-item-actions` 提交行统一右对齐，手机端按钮不再拉成整行宽。
- 表单提交行用 `<UiFormItem class="ui-form-item-actions">` 标记，移动端吸底样式只匹配这个类；`ui-form` 不再使用 `:has()`（Chrome 105+，Chrome 70 会丢弃整条规则）。
- `UiModal` 不要用 `data-starting-style` 隐藏内容：`ModalTrigger` 用 `v-if` 挂载已打开的 modal 时起始态不会移除；只保留 `data-ending-style` 的退场。
- 成员手机卡片：搜索框独占一行 36px；筛选用 `DataTable` 顶部的 chips，不再挂在每张卡片标签上；操作按钮单行展示编辑/发送消息/重置/删除。
- 消息列表（`packages/ui` 的 `WlMsgList`）：消息行和会话项都必须带 `shrink-0`。Chrome 70 会把滚动容器里的列向 flex 子项压到只有 padding 高度（现代浏览器靠自动最小高度掩盖），表现为气泡重叠、头像堆叠。对方消息的发送者名字在气泡上方常显，头像下移同样的高度、仍与气泡顶部对齐；发送状态在气泡左侧；时间、转发、复制、撤回合成一行放在气泡下方，按钮紧挨时间、不分居两侧。这一行始终占位，隐藏时只变透明、高度不变：`< 768px` 或触屏常显，`>= 768px` 且支持 hover 时默认透明、hover 气泡淡入。滚动到距顶部 80px 内自动加载旧消息，加载前后保持首行位置，不要恢复“加载更多”按钮。
- 表格工具栏统一用 `TableToolbar`；手机 action 用 `TableActions` 的 `#mobile` 或 `DataTable` 的 `#card-actions` 全量展开，禁止再新增折叠 dropdown。卡片操作区在手机端右对齐。
- `DataTable` 的行勾选是可选能力：传 `selectable`、`row-key`（行主键字段名）和 `v-model:selected`。表头复选框只选当前页，手机端由卡片上方的 `全选本页` 承担；跨页全选由页面负责，因为只有页面知道完整筛选结果。选中集合由页面维护，导出等动作只消费它。
- 短表单 Modal 高度用 `fit-content`；重置密码等表单用 `UiInputPassword` 和 footer 取消/提交。
- `UiModal` footer 默认是 `flex justify-end gap-2`，操作按钮直接放 footer 或用 flex wrapper；不要用 `text-right` 依赖内联按钮对齐。
- 新增页面/布局组件只用 UnoCSS utilities 或 `unocss.config.ts` 的 shortcuts，不再新增 scoped `<style>`。
- `components/ui` 样式在 `apps/website/unocss/shortcuts/{display,controls,overlay,navigation}.ts`，组件内不再保留 `<style>`。根字号固定 16px，`body` 仍用 `--ui-font-size:14px`；`unocss.config.ts` 把 spacing、字号、行高、圆角和容器宽度统一成 px 主题（4px 步进），让 `p-4`、`text-sm`、`rounded-sm`、`max-md:` 在 16px 根字号下直接可用。shortcut 不要用 px arbitrary value；颜色、阴影和尺寸令牌继续用 `var(--ui-*)`；动态变体类必须写成静态 class map，UnoCSS 不扫描模板字符串。
- org 页头像用容器尺寸（class）控制，不再给 `UiImage` 传固定 width/height，否则移动端缩小会裁切内图。
- 登录页 `.login-form-wrapper` 在手机端 `max-width:320px; margin-inline:auto`。
- 添加群成员列表手机高度用 `calc(100dvh - 220px)`，最低 360px，不再用 `min-w-100` 固定 400px 宽。

### Chrome 70 兼容（移动端下限）

移动端浏览器基线是 Chrome 70（旧 Android WebView）。兼容分三层，彼此独立：

- **构建层**：`@vois/vite-plugin-compat`（`packages/vite-plugin-compat`）固定 `build.target` 与 `cssTarget` 为 `chrome70`，生产构建不再输出 `?.`、`??`、class fields。`preview` 与 `server` 共用同一份 `/v1`、`/v2`、`/voischat` 代理，Chrome 70 验证 skill 直接跑构建产物。
- **运行时层**：`src/compat/chrome70.ts` 提供 `globalThis`、`queueMicrotask`、`Object.fromEntries`、`Object.hasOwn`、`Promise.allSettled`、`String.prototype.replaceAll`、`Element.replaceChildren`、`Element.getAnimations`、`WeakRef`、`FinalizationRegistry`、`AggregateError`、`Blob.prototype.arrayBuffer`、`Blob.prototype.text`、`Array.prototype.at/toSorted/toReversed/toSpliced/with/findLast/findLastIndex`、`String.prototype.at`，并用 `installFlexGapFallback` 给 flex 容器按方向和 wrap 行补子项 margin（原生支持 flex gap 的浏览器自动跳过）。gap 与子项既有 margin 叠加，清除时恢复原内联值；遇到非零 margin 直接跳过会少补一份 gap，消息页 composer 的 `mt-4` 就因此产生了 16px 偏移。`@vois/vite-plugin-compat` 在构建期把该模块转成 classic 内联脚本插进 `index.html` 的 `<head>`；classic 脚本在解析期执行，早于 defer 的 module 入口。**不要把多填充改回 `main.ts` 的 import**：共享 chunk 会在入口 body 执行前运行，脚本会晚于使用方。行分组必须用几何区间重叠判断，不能用 `offsetTop` 相等——`align-items:center` 下同行子项高度不同会被误判为多行。
- **取舍层**：`.claude/skills/verify-chrome70-compat/chrome70-budget.json` 是兼容预算。`dvh`、`min()/max()`、`backdrop-filter`、`:where()`、`:focus-visible`、`:has()`、`@layer`、logical properties 是**已知且接受**的降级；`:has()` 已从 `ui-form` 的吸底提交栏移除，改用 `ui-form-item-actions` 标记类，各带原因和计数上限；登录布局、消息面板和成员选择器的 `dvh` 前面已加 `vh` 回退。新增 CSS 缺口必须先显式进预算。`WeakRef`/`FinalizationRegistry` 是强引用降级，旧浏览器上不回收对应对象。

验证工具集中在 `.claude/skills/verify-chrome70-compat/`：`verify.ts` 检查构建产物语法、内嵌 Worker/Worklet、API 清单与 CSS 预算；`run.ts` 用固定 Chromium 70 跑手机路由、消息单聊/群聊、应用页与弹窗；`visual.ts` 做现代 Chrome 对照的像素比对。用法和预算见该 skill 的 `SKILL.md`。CI 只跑标准 lint、typecheck 和测试，Chrome 70 验证按需由 skill 驱动。

JS API 兼容由标准 `eslint-plugin-compat` 在 `lint:web` 中强制：browsers 为 `chrome 70`，polyfill 列表直接读取 `src/compat/polyfills.json`。新增 Chrome 70 缺失的 API 时，先在 `src/compat/chrome70.ts` 加实现和单测，再登记清单，否则 ESLint 报 `compat/compat`；无法精确实现的（如弱引用）记入 `accepted` 并写明降级语义。`packages/ui` 里的 API 由 skill 的静态门禁对构建产物统一检查。CSS 侧由同一门禁的语法、CSS 预算和 `:has()` 检测兜底；`dvh`、`min()/max()/clamp()` 要手写 `vh`/字面量回退，像素门禁会抓布局回归。

## Code Style

- ESLint: `@antfu/eslint-config` with Vue i18n plugin + TanStack Query rules。本目录由 ESLint 与 `eslint --fix` 管理，SDK 侧由 Oxlint/Oxfmt 管理。
- **No `ref()`**，使用 `shallowRef()` 或 `deepRef()`。
- Explicit imports only: Vue/VueUse/Pinia/Router APIs and project composables/stores/utils are imported where used
- Components auto-imported from `src/components/`, Ui/AMap resolved automatically
- Naming: components PascalCase, composables `use*` camelCase, utils camelCase
- **密码持久化是有意保留的**：`temp-account` 和 `account-history-record` 继续把密码加密后存进 localStorage，密钥在包内可见；刷新后的自动登录依赖它。负责人在 2026-11-28 明确选择了这个取舍，不要把它当漏洞再改掉，要改先找产品决策。对应的缓解是堵住 XSS 入口：不可信文本进 HTML 前用 `~/utils/escapeHtml` 的 `escapeHtml`，头像一类的 URL 用 `safeImageUrl`。
- **列表必须在页签打开时刷新的，给自己的查询设 `staleTime: 0`**：全局 `staleTime` 是 60 秒（`src/modules/vue-query.ts`），`UiTabPane` 又常驻所有页签，页签切换不会重新挂载组件。TanStack 只在 `enabled` 重新变为 true 且数据已过期时才请求。`useSimcardOrders` 的订单查询是这样做的。禁用状态的查询调用 `refetch()` 仍会发请求，刷新时只刷当前生效的那个查询。

## Testing

Product tests are behavior or property tests: `*.behavior.test.ts` or `*.property.test.ts`. Drive a public interface and assert what a user can observe; never `vi.mock` a project module, and let `pnpm lint:tests` reject an unclassified name. `TESTING.md` at the repository root is the contract.

Two profiles share the Vite HMR server. `pnpm dev` is the dev environment: `/v1`, `/v2` and the `/voischat` WebSocket proxy default to the LAN backend `https://192.168.0.106`, where the tiered pool accounts log in (`.claude/skills/verify-account-pool/SKILL.md`). `pnpm dev:prod` is stage: the same server with the production profile, talking to `https://api.voischat.cn`.

log in with `ego-browser` (ego lite). The shared helpers in `.claude/skills/lib/ego-driver.ts` cover login, CDP network capture, and route mocking; the drive recipes live in `.claude/skills/verify-weila-work-web/SKILL.md`.

- **Stage account**: `$WEILA_QA_ACCOUNT` / `$WEILA_QA_PASSWORD`
- **Dev accounts**: the pool tiers, password `$WEILA_POOL_PASSWORD`
- **SIM card mock**: `WEILA_SIMCARD_MOCK=1 pnpm -C apps/website exec vite --port 5194 --strictPort` starts a dev server where `mock/simcard-mock.ts` answers the 流量卡 routes (`corp/simcard/*` and `pay/create-wechat-native-order`), with the same `page` and `size` paging as the real backend. Login and every other request still go through the proxy. It applies to `vite dev` only and never reaches `dist`. `POST /__simcard-mock/reset` restores the sample data. Verify the full paging, selection and payment flows there. Drive it with `.claude/skills/verify-weila-work-web/simcard-flow.sh`; the flows and gotchas are in that skill's `features/simcard-renewal.md`.

## 更新用户手册流程

`docs` 是 VitePress 用户手册。当功能变更需要同步文档或截图时，按以下流程执行：

1. **启动本地服务**
   ```bash
   pnpm dev:prod
   ```
   端口以日志里的 `Local:` 行准，被占用时 Vite 会自动换端口，不要假定 5173

2. **登录并截图**
   使用 `ego-browser` 登录测试账号，按实际交互操作后截图：
   - 账号：`$WEILA_QA_ACCOUNT`
   - 密码：`$WEILA_QA_PASSWORD`
   - 示例脚本（通过 `ego-browser nodejs` 运行）：
     ```js
     const driver = await import('<仓库绝对路径>/.claude/skills/lib/ego-driver.ts')
     const task = await taskSpace('weila docs screenshots')
     const page = task.page('p1')
     await driver.ensureLogin(page, '<dev server 日志里的 Local: 地址>', process.env.WEILA_QA_ACCOUNT, process.env.WEILA_QA_PASSWORD)
     console.log(await page.snapshot())
     await page.screenshot({ path: '<仓库绝对路径>/docs/assets/xxx.png' }) // 必须绝对路径
     await task.finish({ keep: [] })
     ```
   - 新截图统一保存到 `docs/assets/`，使用 kebab-case 描述性文件名。
   - 更新现有截图时尽量保持同名，避免修改 markdown 引用。

3. **更新文档内容**
   - Markdown 源文件位于 `docs/` 及其子目录。
   - 子目录中的 markdown 引用图片时使用 `../assets/<filename>.png`。
   - 新增/拆分类别时同步更新 `docs/.vitepress/config.mts` 的 `sidebar`。
   - 删除或迁移旧页面后，检查首页 `docs/index.md` 的链接是否失效。

4. **构建验证**
   ```bash
   pnpm docs:build
   ```
   确保无构建错误，且 `docs/.vitepress/dist/` 中生成了新增/修改的页面和图片。

5. **清理环境**
   - 用 `task.finish({ keep: [] })` 结束 `ego-browser` TaskSpace。
   - 停止 `pnpm dev:prod` 后台进程。
   - 检查 `git status`，撤销无关文件变更（如 `apps/website/src/components.d.ts` 等自动生成的文件）。
