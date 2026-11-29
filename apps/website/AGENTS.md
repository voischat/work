# Weila Work Web Console

Vue 3 + TS 企业管理台（`apps/website`）。企业通讯：通讯录、消息、设备、组织架构。

## Tech

- **UI**: 自研 `src/components/ui/Ui*` + `src/styles/tokens.css`；Arco Design Vue 2.57 迁移中，UnoCSS 66.1、Less、Iconify (Carbon/Ph)
- **HTTP**: Axios + ofetch
- **Router**: Vue Router + auto-routing (unplugin-vue-router)
- **State**: Pinia
- **Forms**: Valibot
- **Maps**: Vue AMap (Gaode)
- **Query**: TanStack Vue Query
- **i18n**: Vue i18n

## UI migration (Arco to Ui)

Arco Design Vue 正在被自研组件替换。新代码只使用 `src/components/ui` 下的 `Ui*` 组件和 `src/styles/tokens.css` 的 `--ui-*` 令牌，不要新增 Arco 用法。

- 已完成：toast、Iconify 图标、设计令牌、Button、Input 家族、Tag、Space、Link、Avatar、Spin、Card、PageHeader、Breadcrumb、Descriptions、Statistic、List、Empty、Skeleton、Result、Image、BackTop、Trigger/Tooltip/Dropdown/Popconfirm/Select/Option/AutoComplete/DatePicker、Modal、Checkbox/Radio/Switch、Menu、Tabs/Steps/Carousel。
- 待迁移：Upload/ResizeBox、Form/FormItem 与 `zod-arco-rules`、App.vue 的 locale/config-provider、Arco 依赖与 Vite 插件。
- 视觉规格以 Arco 运行时计算样式为准（32px 控件、2px 圆角、`#165DFF` 主色等已固化在 tokens）。桌面端按 1440×900 逐页和逐弹窗截图比对；SSIM 差异集中在文字抗锯齿和 1px 边框是可接受的，布局位移不可接受。
- 组件约定的 API 使用自有命名（`variant`/`intent`/`clearable`/`htmlType`/`maxlength`/`showWordLimit`）。不要再把 Arco 的 props 原样搬进新组件。
- Scoped 样式会覆盖 UnoCSS 工具类（属性选择器提高特异性）。组件基础样式不要设置调用方需要覆盖的 `position`、`width`、`flex` 或 padding 工具类；需要时让工具类生效或在迁移时改成内联样式。
- Vue scoped CSS 的 `:slotted()` 里不要用兄弟组合器（如 `:slotted(* + *)`），它会编译成非法选择器并在 lightningcss 压缩时失败；用 `:slotted(*:first-child)` 反向覆盖。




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

## Code Style

- ESLint: `@antfu/eslint-config` with Vue i18n plugin + TanStack Query rules。本目录由 ESLint 与 `eslint --fix` 管理，SDK 侧由 Oxlint/Oxfmt 管理。
- **No `ref()`**，使用 `shallowRef()` 或 `deepRef()`。
- Explicit imports only: Vue/VueUse/Pinia/Router APIs and project composables/stores/utils are imported where used
- Components auto-imported from `src/components/`, Arco/Radix/AMap resolved automatically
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
