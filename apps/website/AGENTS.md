# Weila Work Web Console

Vue 3 + TS 企业管理台（`apps/website`）。企业通讯：通讯录、消息、设备、组织架构。

## Tech

- **UI**: 自研 `src/components/ui/Ui*` + `src/styles/tokens.css`；UnoCSS 66.1、Less、Iconify (Carbon/Ph)
- **HTTP**: Axios + ofetch
- **Router**: Vue Router + auto-routing (unplugin-vue-router)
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
- 短表单 Modal 高度用 `fit-content`；重置密码等表单用 `UiInputPassword` 和 footer 取消/提交。
- `UiModal` footer 默认是 `flex justify-end gap-2`，操作按钮直接放 footer 或用 flex wrapper；不要用 `text-right` 依赖内联按钮对齐。
- 新增页面/布局组件只用 UnoCSS utilities 或 `unocss.config.ts` 的 shortcuts，不再新增 scoped `<style>`。
- `components/ui` 样式在 `apps/website/unocss/shortcuts/{display,controls,overlay,navigation}.ts`，组件内不再保留 `<style>`。根字号固定 16px，`body` 仍用 `--ui-font-size:14px`；`unocss.config.ts` 把 spacing、字号、行高、圆角和容器宽度统一成 px 主题（4px 步进），让 `p-4`、`text-sm`、`rounded-sm`、`max-md:` 在 16px 根字号下直接可用。shortcut 不要用 px arbitrary value；颜色、阴影和尺寸令牌继续用 `var(--ui-*)`；动态变体类必须写成静态 class map，UnoCSS 不扫描模板字符串。
- org 页头像用容器尺寸（class）控制，不再给 `UiImage` 传固定 width/height，否则移动端缩小会裁切内图。
- 登录页 `.login-form-wrapper` 在手机端 `max-width:320px; margin-inline:auto`。
- 添加群成员列表手机高度用 `calc(100dvh - 220px)`，最低 360px，不再用 `min-w-100` 固定 400px 宽。

### Chrome 70 兼容（移动端下限）

移动端浏览器基线是 Chrome 70（旧 Android WebView）。兼容分三层，彼此独立：

- **构建层**：`vite.config.ts` 固定 `build.target` 与 `cssTarget` 为 `chrome70`，生产构建不再输出 `?.`、`??`、class fields。`preview` 与 `server` 共用同一份 `/v1`、`/v2`、`/voischat` 代理，`compat:ui` 直接跑构建产物。
- **运行时层**：`src/compat/chrome70.ts` 提供 `globalThis`、`queueMicrotask`、`Object.fromEntries`、`Object.hasOwn`、`Promise.allSettled`、`String.prototype.replaceAll`、`Element.replaceChildren`、`Element.getAnimations`、`WeakRef`、`FinalizationRegistry`、`AggregateError`、`Blob.prototype.arrayBuffer`、`Blob.prototype.text`、`Array.prototype.at/toSorted/toReversed/toSpliced/with/findLast/findLastIndex`、`String.prototype.at`，并用 `installFlexGapFallback` 给 flex 容器按方向和 wrap 行补子项 margin（原生支持 flex gap 的浏览器自动跳过）。gap 与子项既有 margin 叠加，清除时恢复原内联值；遇到非零 margin 直接跳过会少补一份 gap，消息页 composer 的 `mt-4` 就因此产生了 16px 偏移。`vite.config.ts` 的 `chrome70-polyfills` 插件在构建期把该模块转成 classic 内联脚本插进 `index.html`；classic 脚本在解析期执行，早于 defer 的 module 入口。**不要把多填充改回 `main.ts` 的 import**：共享 chunk 会在入口 body 执行前运行，脚本会晚于使用方。行分组必须用几何区间重叠判断，不能用 `offsetTop` 相等——`align-items:center` 下同行子项高度不同会被误判为多行。
- **取舍层**：`compat/chrome70-budget.json` 是兼容预算。`dvh`、`min()/max()`、`backdrop-filter`、`:where()`、`:focus-visible`、`:has()`、`@layer`、logical properties 是**已知且接受**的降级；`:has()` 已从 `ui-form` 的吸底提交栏移除，改用 `ui-form-item-actions` 标记类，各带原因和计数上限；登录布局、消息面板和成员选择器的 `dvh` 前面已加 `vh` 回退。新增 CSS 缺口必须先显式进预算。`WeakRef`/`FinalizationRegistry` 是强引用降级，旧浏览器上不回收对应对象。

门禁：

| Command | What |
|---------|------|
| `pnpm -C apps/website run compat:static` | 构建产物形式化检查；先 `pnpm build:web`。语法门禁（ES2019 + dynamic import/import.meta，禁 `?.`、`??`、逻辑赋值、class fields；同时扫描 SDK 内嵌在字符串里的 Worker 与 AudioWorklet 源码）、缺失 API 必须多填充或进预算、CSS 计数棘轮、内联多填充存在性。`--self-test` 先跑 18 个校准样例；`--write` 在修复后收紧 CSS 计数 |
| `pnpm -C apps/website run compat:ui` | 下载并校验 pin 的 Chromium 70（r587811），自动起 preview，按 `390×844` 登录 stage（读 `WEILA_QA_ACCOUNT`/`WEILA_QA_PASSWORD`），检查五个手机主路由（含工作台消息页的 SDK 初始化）无横向溢出、tabbar 可见、无未捕获异常；随后打开第一个单聊和最后一个群聊，验证消息行高不低于 40px、composer 存在、消息列表可滚动、群聊图片消息渲染；再检查应用管理的删除按钮为 danger 且右对齐、创建弹窗有 max-height 且内容不塌陷，以及成员编辑弹窗高度不超过视口并内部滚动，截图和 `report.json` 写入 `compat/artifacts/`（gitignored） |
| `pnpm -C apps/website run compat:visual` | 严格前后像素比对：现代 Google Chrome 作参考，Chrome 70 作被测，同账号同视口逐路由截图，`pixelmatch` 出 diff 图和差异比例。预算在 `compat/visual-budget.json`（主页面 0.05%；消息列表 0.49%、会话 0.30%，差额来自字体抗锯齿和默认头像渲染；应用页与两个弹窗单独计量）；超过预算即失败。采集期隐藏 toast、滚动条、关闭动画、移出鼠标并 blur，消息页滚到底部后截图。`--write` 在确认 diff 后收紧预算 |

CI 只跑 `compat:static`（web-build job）。`compat:ui` 的浏览器包目前只 pin 了 macOS，Linux 要在启用 CI 前补上 snapshot revision 与 sha256。

SDK 的 `packages/core/rspack.config.mts` 与 `rspack.worklets.config.mts` 把 SWC 目标固定在 `es2019`：网络 Worker 和 AudioWorklet 的源码是以字符串嵌进 bundle 的，网站构建的 `chrome70` 目标不会改写字符串内容，升高 SDK 目标会重新引入 Chrome 70 无法解析的 `?.`/`??`。

新增缺失 API 的流程：先在 `src/compat/chrome70.ts` 实现并加单测，再把名字加入预算 `apis.polyfilled`；无法精确实现的（如弱引用）在预算和本节记录降级语义。

### 兼容性 lint（源级）

`pnpm -C apps/website run lint:compat` 在源码层拦截 Chrome 70 无法执行的写法，每条 finding 都带替代方案。`--fix` 为无回退的 `dvh` 插入上一行 `vh`，`--self-test` 跑 7 个校准样例。规则覆盖 `apps/website/src`、`apps/website/unocss` 和 `packages/ui/src`，并已接入 `pnpm lint` 与 CI 的 web-checks。

| Rule | 拦截 | 替代方式 |
|------|------|----------|
| `css-has` | `:has()` | 改用标记类（如 `ui-form-item-actions`）或重构选择器；Chrome 70 会丢弃整条规则 |
| `css-dvh-no-fallback` | 没有 `vh` 回退的 `dvh` 声明 | 上一行声明同属性的 `vh`；`--fix` 自动插入 |
| `css-function-no-fallback` | 没有字面量回退的 `min()/max()/clamp()` | 上一行加同属性的字面量回退 |
| `inline-style-function` | `style`/`body-style`/`width`/`height` 属性里的 `min/max/clamp` | 移到有回退的 CSS 规则，或换成等价的 `vh`/`px` 组合 |
| `js-api` | Chrome 70 缺失且未登记在 `chrome70-budget.json` 的 API | 在 `src/compat/chrome70.ts` 加 polyfill 和单测，登记到 `apis.polyfilled`；无法精确 polyfill 时记入 `apis.accepted` |

`compat:static` 仍在构建产物层检查语法、API 与 CSS 预算，两者互补。

## Code Style

- ESLint: `@antfu/eslint-config` with Vue i18n plugin + TanStack Query rules。本目录由 ESLint 与 `eslint --fix` 管理，SDK 侧由 Oxlint/Oxfmt 管理。
- **No `ref()`**，使用 `shallowRef()` 或 `deepRef()`。
- Explicit imports only: Vue/VueUse/Pinia/Router APIs and project composables/stores/utils are imported where used
- Components auto-imported from `src/components/`, Ui/Radix/AMap resolved automatically
- Naming: components PascalCase, composables `use*` camelCase, utils camelCase
- **密码持久化是有意保留的**：`temp-account` 和 `account-history-record` 继续把密码加密后存进 localStorage，密钥在包内可见；刷新后的自动登录依赖它。负责人在 2026-11-28 明确选择了这个取舍，不要把它当漏洞再改掉，要改先找产品决策。对应的缓解是堵住 XSS 入口：不可信文本进 HTML 前用 `~/utils/escapeHtml` 的 `escapeHtml`，头像一类的 URL 用 `safeImageUrl`。

## Testing

Two profiles share the Vite HMR server. `pnpm dev` is the dev environment: `/v1`, `/v2` and the `/voischat` WebSocket proxy default to the LAN backend `https://192.168.0.106`, where the tiered pool accounts log in (`.claude/skills/verify-account-pool/SKILL.md`). `pnpm dev:prod` is stage: the same server with the production profile, talking to `https://api.voischat.cn`.

log in with `ego-browser` (ego lite). The shared helpers in `.claude/skills/lib/ego-driver.ts` cover login, CDP network capture, and route mocking; the drive recipes live in `.claude/skills/verify-weila-work-web/SKILL.md`.

- **Stage account**: `$WEILA_QA_ACCOUNT` / `$WEILA_QA_PASSWORD`
- **Dev accounts**: the pool tiers, password `$WEILA_POOL_PASSWORD`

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
