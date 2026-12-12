# Weila Work Web Console

Vue 3 + TS 企业管理台（`apps/website`）。企业通讯：通讯录、消息、设备、组织架构。

## Architecture

- UI 全部使用 `src/components/ui` 下的 `Ui*` 组件和 `src/styles/tokens.css` 的 `--ui-*` 令牌。Arco Design Vue 已于 2026-11-29 完全移除，`pnpm arco:usage --gate` 在 CI 拦截标签、类型、导入和 `.arco-*` 选择器回归。
- 规格来源：Arco 运行时计算样式已固化进 tokens 和 UnoCSS shortcuts（32px 控件、2px 圆角、`#165DFF` 主色、Modal 垂直居中、水平表单标签列 100px）。API 使用自有命名（`variant`/`intent`/`clearable`/`htmlType`/`maxlength`/`showWordLimit`）。
- 主题：单标记是 `<html>` 的 `.dark` class（UnoCSS `dark:` 默认 class 模式，直接可用）。`tokens.css` 用 `:root`（light，含 `color-scheme: light`）和 `html.dark`（dark，Arco dark 色板）双块声明同一组 `--ui-color-*`；非颜色令牌只在 light。`index.html` head 内联 ES5 脚本在绘制前按 localStorage `theme`（`light`/`dark`，缺省跟随系统）预置 class，`src/modules/theme.ts` 是唯一状态机：override 存于 `theme`，`toggle()` 只在点击时求值（目标 == system 则删除 override，否则写入；OS 变化不改 override），navbar 的图标按钮桌面/手机共用。颜色一律走令牌（`dark:check` 门禁拦字面量）；`packages/ui` 的组件用自带的 `--wl-*` 令牌（light 默认 + `html.dark` 覆盖，宿主只负责挂 `.dark`）。双主题运行时验证用 `.claude/skills/verify-dark-mode/SKILL.md`。
- HTTP：`@wl/network` client（`.fetch` 是 ofetch，`.request` 是 axios）。读走 `useWeilaFetch` 或 `fetchWeilaQuery`/`fetchWeilaV1Query`，写走 `useWeilaMutation`，上传走 `utils/upload.ts`；不要在已记录例外（auth refresh、CDN blob 下载、流量卡续费状态机）之外直接调用 `v2.fetch`。组织数据变更后用 `invalidateOrgData(qc)` 失效缓存，让成员/部门/群组缓存和计数一起更新。
- 桌面端按 1440×900 逐页和逐弹窗截图；不追 1px 或动画时长完全一致，布局位移和横向溢出不可接受。

## UI components

- 行为层由 Vercel UI SDK（`@ui-sdk/vue` + `@ui-sdk/core`，beta）的 parts/behaviors 驱动，外观仍由 `Ui*` + tokens 控制。改这些组件前读 `apps/website/node_modules/@ui-sdk/vue/docs/llms.txt` 和对应组件文档。
- Ui 组件不使用 scoped 样式；调用方需要覆盖的布局属性不要写进组件基础 shortcut，交给调用点的 utility。SDK 组件根可能是 fragment（Switch/Checkbox/Radio），所以 Ui 样式全部走全局 shortcut，依赖唯一 `ui-*` 类名，不依赖父组件 scoped `data-v`。
- Vue scoped CSS 的 `:slotted()` 里不要用兄弟组合器（如 `:slotted(* + *)`），它会编译成非法选择器并在 lightningcss 压缩时失败；用 `:slotted(*:first-child)` 反向覆盖。
- 弹层统一用 SDK parts：`UiPopover`（Popover）、`UiDropdown`（Menu）、`UiTooltip`（Tooltip）；`UiTrigger`/`usePopup` 已删除。触发器用 scoped slot 接收 `{ props }` 并绑定到原生 button 或组件，不要把 SDK Trigger 再包一层 button。`UiDropdown` 的内容项是 `UiDoption` → SDK `MenuItem`，`hideOnSelect` 映射到 `closeOnSelect`；Popover 内容的自有背景/边框由调用点的 class 提供。
- 组件陷阱：`UiDatePicker` 的 `CalendarDay` 渲染 `<td>`，样式写在 cell 和内部 label 上，不要按 button 写；`disabledDate` 转成 SDK 的 ISO `unavailable` 谓词。`UiInput` 的 `InputClear` 用 `value-change` 的 `clear-press` reason 驱动 `clear`。消息页 `Resizable` 的 `min-size`/`max-size` 要写 `"320px"` 字符串，数字会被当成百分比。侧栏 `UiMenu`/`UiSubMenu` 用 SDK Tree；TreeGroup 需要 keep-mounted，current/expanded 才能识别隐藏子项。`UiImagePreview` 用 SDK Dialog，图片预览进入 top layer。`UiAutoComplete` 按可见数据本地过滤，避免空列表弹层。`UiPopconfirm` 的默认 slot 是触发器按钮文字，触发器按钮属性用 `trigger-*` props，不要再嵌套 `UiButton`。
- `tokens.css` 顶部声明 `@layer ui-sdk`，并提供 `[data-slot][hidden]` 规则；不要 import `@ui-sdk/core/web.css` 的默认视觉。
- `components/ui` 样式在 `apps/website/unocss/shortcuts/{display,controls,overlay,navigation}.ts`，组件内不再保留 `<style>`。根字号固定 16px，`body` 仍用 `--ui-font-size:14px`；`unocss.config.ts` 把 spacing、字号、行高、圆角和容器宽度统一成 px 主题（4px 步进），并把 `--ui-color-*`/`--ui-shadow-popup` 映射进 theme colors/boxShadow。颜色和阴影一律用主题工具类（`bg-bg-1`、`text-text-1`、`border-border-2`、`shadow-popup`），class name 里禁止 `var(--ui-*)`（`dark:check` 的 varclass 检查拦截）；`var(--ui-*)` 只允许出现在 scoped `<style>` 的 CSS 声明和 `-rgb` 令牌的 rgba 组合里。动态变体类必须写成静态 class map，UnoCSS 不扫描模板字符串。
- 新增页面/布局组件只用 UnoCSS utilities 或 `unocss.config.ts` 的 shortcuts，不再新增 scoped `<style>`。
- 暗色主题由 `pnpm dark:check` 静态门禁守护（`scripts/check-dark-theme.ts`）：校验 tokens.css 的 `:root`/`html.dark` 令牌集合 parity（字体/圆角/高度/z-index 令牌可只在 light）和双侧 `color-scheme`，扫描网站与 `packages/ui/src` 的硬编码颜色字面量（hex、rgb/hsl 函数、CSS 具名色；`rgb(var(--ui-*-rgb))` 是消费 `-rgb` 令牌的合法写法），并拦截 `light-dark()`/`:has()`。容忍量记在 `scripts/dark-theme-budget.json`；清掉某文件的字面量后跑 `node scripts/check-dark-theme.ts --seed` 重算，预算只许收缩不许膨胀。

## Mobile

- 断点：`< 768px` 为手机。默认布局隐藏侧栏，导航栏出现菜单按钮，`SideBar` 进入抽屉；DataTable 切换为两列卡片；表单标签上置、输入全宽；`UiSteps` 纵向；消息页单栏（会话列表/聊天二选一，带返回）；位置/群组设置面板以全屏覆盖层出现。
- 桌面端 `>= 768px` 保持结构和可读性；视觉验证看布局、间距和控件尺寸，不追逐像素 SSIM。平板 768–1023 仍使用桌面壳与横向滚动表格。
- 新组件必须在 `< 768px` 下可用：不要在 scoped 样式里写死宽度；表单、弹窗、表格按上述行为适配。安全区使用 `env(safe-area-inset-*)`。手机列表卡片只展示可扫读字段；次要列用 `TableColumn.mobileHide` 隐藏，详情留在编辑弹窗。
- UnoCSS 的 `md:` 变体与同属性基础类冲突时可能被基础类覆盖（`hidden md:flex`、`flex-col md:flex-row` 都遇到过）。关键布局用显式 `@media (min-width: 768px)`，不要依赖工具类产出顺序。
- 移动验证：ego-browser 设 `390×844`、`mobile: true`，逐页检查 `document.documentElement.scrollWidth <= innerWidth`，并走登录、表格筛选/编辑、抽屉导航、消息会话、文件/位置面板。
- 手机端 `MobileTabBar` 三个主路由（主页/通讯录/工作台）是布局 grid 的底行，不是 fixed 覆盖；`app-content` 高度自动减去 tabbar。通讯录、工作台 tab 进入 `/contact`、`/workbench` 根页，根页用 `SectionIndex` 两列卡片跳转子页面。
- 所有嵌套子路由的返回放在页面级 `UiPageHeader`，与通讯录子页一致；section 根页（`/home`、`/contact`、`/workbench`、`/message`）不放 back，不要在 Navbar 放 route back。企业主页是 `/home`（`/` 只做 redirect），认证信息在 `/home/legal`，从企业详情的“认证”按钮进入；通讯录根页 `SectionIndex` 只有部门、群组、成员三个入口。
- `UiModal` 不要改回手机端全屏：宽度 `100vw - 32px`、最大高度 `100dvh - 64px`、圆角居中；`styles/main.css` 为 Chrome 70 提供 `vh` 回退覆盖，并用应用 z 令牌压过 SDK 在旧浏览器上的内联 `z-index`，防止遮罩盖住弹窗。弹窗底部操作按钮和 `ui-form-item-actions` 提交行统一右对齐，手机端按钮不再拉成整行宽。
- 表单提交行用 `<UiFormItem class="ui-form-item-actions">` 标记，移动端吸底样式只匹配这个类；`ui-form` 不再使用 `:has()`（Chrome 105+，Chrome 70 会丢弃整条规则）。
- `UiModal` 不要用 `data-starting-style` 隐藏内容：`ModalTrigger` 用 `v-if` 挂载已打开的 modal 时起始态不会移除；只保留 `data-ending-style` 的退场。
- 消息列表（`packages/ui` 的 `WlMsgList`）：消息行和会话项都必须带 `shrink-0`。Chrome 70 会把滚动容器里的列向 flex 子项压到只有 padding 高度（现代浏览器靠自动最小高度掩盖），表现为气泡重叠、头像堆叠。对方消息的发送者名字在气泡上方常显，头像下移同样的高度、仍与气泡顶部对齐；发送状态在气泡左侧；时间、转发、复制、撤回合成一行放在气泡下方，按钮紧挨时间、不分居两侧。这一行始终占位，隐藏时只变透明、高度不变：`< 768px` 或触屏常显，`>= 768px` 且支持 hover 时默认透明、hover 气泡淡入。滚动到距顶部 80px 内自动加载旧消息，加载前后保持首行位置，不要恢复“加载更多”按钮。
- 表格工具栏统一用 `TableToolbar`；手机 action 用 `TableActions` 的 `#mobile` 或 `DataTable` 的 `#card-actions` 全量展开，禁止再新增折叠 dropdown。卡片操作区在手机端右对齐。
- `DataTable` 的跨页全选由页面负责，因为只有页面知道完整筛选结果；选中集合由页面维护，导出等动作只消费它。表头复选框只选当前页，手机端由卡片上方的 `全选本页` 承担。

### Chrome 70 兼容（移动端下限）

移动端浏览器基线是 Chrome 70（旧 Android WebView）。兼容分三层，彼此独立：

- **构建层**：`@vois/vite-plugin-compat`（`packages/vite-plugin-compat`）固定 `build.target` 与 `cssTarget` 为 `chrome70`，生产构建不再输出 `?.`、`??`、class fields。`preview` 与 `server` 共用同一份 `/v1`、`/v2`、`/voischat` 代理，Chrome 70 验证 skill 直接跑构建产物。
- **运行时层**：`src/compat/chrome70.ts` 补齐缺失 API，`@vois/vite-plugin-compat` 在构建期把该模块转成 classic 内联脚本插进 `index.html` 的 `<head>`；classic 脚本在解析期执行，早于 defer 的 module 入口。**不要把多填充改回 `main.ts` 的 import**：共享 chunk 会在入口 body 执行前运行，脚本会晚于使用方。`installFlexGapFallback` 给 flex 容器按方向和 wrap 行补子项 margin（原生支持 flex gap 的浏览器自动跳过）。gap 与子项既有 margin 叠加，清除时恢复原内联值；遇到非零 margin 直接跳过会少补一份 gap，消息页 composer 的 `mt-4` 就因此产生了 16px 偏移。行分组必须用几何区间重叠判断，不能用 `offsetTop` 相等——`align-items:center` 下同行子项高度不同会被误判为多行。
- **取舍层**：`.claude/skills/verify-chrome70-compat/chrome70-budget.json` 是兼容预算。已知且接受的降级各带原因和计数上限；新增 CSS 缺口必须先显式进预算。`WeakRef`/`FinalizationRegistry` 是强引用降级，旧浏览器上不回收对应对象。

验证工具集中在 `.claude/skills/verify-chrome70-compat/`：`verify.ts` 检查构建产物语法、内嵌 Worker/Worklet、API 清单与 CSS 预算；`run.ts` 用固定 Chromium 70 跑手机路由、消息单聊/群聊、应用页与弹窗；`visual.ts` 做现代 Chrome 对照的像素比对。用法和预算见该 skill 的 `SKILL.md`。CI 只跑标准 lint、typecheck 和测试，Chrome 70 验证按需由 skill 驱动。

JS API 兼容由标准 `eslint-plugin-compat` 在 `lint:web` 中强制，polyfill 列表读取 `src/compat/polyfills.json`。新增 Chrome 70 缺失的 API 时，先在 `src/compat/chrome70.ts` 加实现和单测，再登记清单，否则 ESLint 报 `compat/compat`；无法精确实现的（如弱引用）记入 `accepted` 并写明降级语义。`packages/ui` 里的 API 由 skill 的静态门禁对构建产物统一检查。CSS 侧由同一门禁的语法、CSS 预算和 `:has()` 检测兜底；`dvh`、`min()/max()/clamp()` 要手写 `vh`/字面量回退，像素门禁会抓布局回归。

## Code Style

- 命名：components PascalCase，composables `use*` camelCase，utils camelCase。
- **密码持久化是有意保留的**：`temp-account` 和 `account-history-record` 继续把密码加密后存进 localStorage，密钥在包内可见；刷新后的自动登录依赖它。负责人在 2026-11-28 明确选择了这个取舍，不要把它当漏洞再改掉，要改先找产品决策。对应的缓解是堵住 XSS 入口：不可信文本进 HTML 前用 `~/utils/escapeHtml` 的 `escapeHtml`，头像一类的 URL 用 `safeImageUrl`。
- **列表必须在页签打开时刷新的，给自己的查询设 `staleTime: 0`**：全局 `staleTime` 是 60 秒（`src/modules/vue-query.ts`），`UiTabPane` 又常驻所有页签，页签切换不会重新挂载组件。TanStack 只在 `enabled` 重新变为 true 且数据已过期时才请求。`useSimcardOrders` 的订单查询是这样做的。禁用状态的查询调用 `refetch()` 仍会发请求，刷新时只刷当前生效的那个查询。

## Testing

`TESTING.md` at the repository root is the contract.

Log in with `ego-browser` (ego lite). The shared helpers in `.claude/skills/lib/ego-driver.ts` cover login, CDP network capture, and route mocking; the drive recipes live in `.claude/skills/verify-weila-work-web/SKILL.md`.

- **Stage account**: `$WEILA_QA_ACCOUNT` / `$WEILA_QA_PASSWORD`
- **Dev accounts**: the pool tiers, password `$WEILA_POOL_PASSWORD` (`.claude/skills/verify-account-pool/SKILL.md`)
- **SIM card mock**: `WEILA_SIMCARD_MOCK=1 pnpm -C apps/website exec vite --port 5194 --strictPort` starts a dev server where `mock/simcard-mock.ts` answers the 流量卡 routes (`corp/simcard/*` and `pay/create-wechat-native-order`), with the same `page` and `size` paging as the real backend. Login and every other request still go through the proxy. It applies to `vite dev` only and never reaches `dist`. `POST /__simcard-mock/reset` restores the sample data. Verify the full paging, selection and payment flows there. Drive it with `.claude/skills/verify-weila-work-web/simcard-flow.sh`; the flows and gotchas are in that skill's `features/simcard-renewal.md`.

## 更新用户手册流程

`docs` 是 VitePress 用户手册。功能变更需要同步文档或截图时，按 `.claude/skills/update-user-manual/SKILL.md` 执行。

End-to-end tests use e2e; read .agents/skills/e2e/SKILL.md before writing or running one.
