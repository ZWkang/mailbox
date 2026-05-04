# Account System SQLite

## Context

- 用户要实现完整本机邮箱账号体系，不做 App 用户登录体系。
- 当前项目已有 IMAP + SMTP 纵切，但账号长期存储仍是 `mail-accounts.json`，邮件数据只在同步后留在 React 状态中。
- 设置页账号表单已能保存、测试、删除账号，但布局笨重并有溢出风险。
- 账号配置表单目前仍由页面级 draft + 手写 `<input>` 管理，用户要求引入 `react-hook-form` 并结合 shadcn 表单组件。
- 搜索当前只是中栏内存 filter，不能覆盖本地已同步邮件。
- 纠错者反馈指出 native module 打包、JSON 文本 buffer、旧 JSON 迁移、FTS 事务维护和搜索范围文案是首版关键风险。
- Relevant paths: `src/main/host/`, `src/ipc/mail/`, `src/actions/mail.ts`, `src/features/settings/`, `src/features/mailbox/`, `src/tests/unit/`

## Scope

- In scope:
  - 引入 Drizzle schema + Electron/Node 内置 `node:sqlite`，SQLite 作为账号和邮件缓存的持久化 source of truth。
  - 新增 schema-backed 本地数据库层、初始化和迁移入口。
  - 账号配置支持表单模式和严格 JSON 文本模式，两者共用同一个 input schema/draft。
  - 账号配置、IMAP/SMTP server settings、加密 secret blob 写入 SQLite。
  - 旧 `mail-accounts.json` 只作为一次性迁移来源，不再作为长期写入路径。
  - 邮件缓存保存 folders、message summaries、`bodyText`、flags、UID 信息和显式同步状态。
  - 搜索使用 SQLite FTS5 + `@node-rs/jieba` 预分词，默认全局搜索本地已同步邮件；搜索时不实时请求 IMAP。
  - UIDVALIDITY 变化时重建对应文件夹缓存。
  - 重构账号设置 UI，修复配置表单溢出和模式切换体验。
  - 补充 focused unit/render tests。
- Out of scope:
  - 不做 App 用户账号、云同步账号或服务端账户中心。
  - 不做 OAuth2 授权流程。
  - 不做后台常驻自动同步、IMAP IDLE 或定时轮询。
  - 不保存 raw MIME、未清洗 HTML 或附件二进制。
  - 不引入 Exchange/EWS、Gmail API、Graph API 或自定义后端邮件协议。
  - 不引入独立搜索服务或语义向量搜索。
  - 不做账号配置导出按钮；JSON 文本模式只是当前 draft 的另一种编辑器。

## Decisions

- SQLite + Drizzle schema 是持久化 source of truth；旧 `mail-accounts.json` 只做一次性迁移输入。
- `better-sqlite3` 在本机打包验证中要求 Electron ABI rebuild，但当前 CLT/Xcode 环境无法完成 `node-gyp`；本切片改用 Electron 41 可用的 `node:sqlite`，避免新增不可打包的原生编译点。
- Native module 必须显式处理：`node:sqlite`、`@node-rs/jieba` 和 `@node-rs/jieba/dict` 在 Vite main build 中 external；Electron Forge 只复制 `@node-rs/jieba` 及已安装平台 binding，并注册 Auto Unpack Natives 插件。
- 表单模式和 JSON 文本模式拥有各自 UI buffer，但 parse/save/test 统一到 canonical input schema；JSON 在设置页中作为高级账号配置入口，不作为主要添加账号路径。
- 表单模式使用 `react-hook-form` + shadcn form primitives 管理字段；JSON 文本模式继续保持独立 buffer。
- 账号唯一性按 `(emailAddress, imap.host, imap.username)` 判断。
- 旧 JSON 损坏且 SQLite 为空时，不静默跳过；账号读取/迁移路径显式报错并让 UI 暴露错误。
- 第一版显式同步范围沿用当前文件夹最新 50 封；全局搜索只覆盖本地已同步窗口，不暗示全邮箱历史搜索。
- `bodyText` only 是首版取舍：HTML-only 邮件可能阅读/搜索退化，后续不在本切片解决。
- FTS 索引在 message upsert、账号删除和 UIDVALIDITY 重建时与消息数据同事务维护。

## Checklist

- [x] Capture agreed decisions in a plan.
- [x] Incorporate critic-agent corrections before broad implementation.
- [x] Add SQLite/Drizzle dependencies and database schema/migration surface.
- [x] Replace long-term account JSON store with SQLite-backed store and one-time JSON migration.
- [x] Persist synced folders/messages/bodies/search documents in SQLite.
- [x] Add global local mail search IPC/action using FTS5 + jieba pre-tokenization.
- [x] Rework settings account configuration UI with form/text modes over one draft.
- [x] Add shadcn form primitives and migrate the settings account form to `react-hook-form`.
- [x] Update mailbox page to read cached data/search results from the new service boundary.
- [x] Add focused tests for storage, migration, sync cache, search, and UI configuration modes.
- [x] Run verification.

## Verification

- Commands to run:
  - `bun install`
  - `bun run check`
  - `bun run test`
  - `bun run package`
  - `bun run test:e2e`
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src package.json bun.lock`
- Result:
  - `bun install`: completed during dependency install; Bun reported the existing nested overrides warning.
  - `bun run check -- --max-diagnostics=100`: passed.
  - `bun run test`: passed, 13 files / 45 tests.
  - `bun run package`: passed for darwin arm64 after switching persistence runtime to `node:sqlite` and externalizing it in the main Vite build.
  - `bun run test:e2e`: passed, 1 Chromium/Electron test.
  - `git diff --check`: passed.
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src package.json bun.lock forge.config.ts vite.main.config.mts drizzle.config.ts`: no matches.
  - `bun run check -- --max-diagnostics=100`: passed after the `react-hook-form` migration.
  - `bun run test src/tests/unit/settings-page.test.tsx`: passed, 8 tests.
  - `bun run test`: passed, 13 files / 46 tests.
  - `git diff --check`: passed after the `react-hook-form` migration.
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src package.json bun.lock`: no matches after the `react-hook-form` migration.

## Status

- Current status: implemented and verified, including the focused `react-hook-form` + shadcn account-form migration and the later single-screen account configuration redesign.
