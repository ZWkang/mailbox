# Mail Protocol Vertical Slice

## Context

- 用户要求设计并实现 SMTP + IMAP 协议接入。
- 当前邮箱首页仍使用 feature-local demo data；设置页只有基础壳。
- 项目协议边界已明确：IMAP 负责收信、文件夹、同步、读取；SMTP 负责发信。
- Relevant paths: `src/main/host/`, `src/ipc/`, `src/actions/`, `src/features/mailbox/`, `src/features/settings/`, `src/tests/unit/`

## Scope

- In scope:
  - 新增主进程邮件账号存储、IMAP 服务和 SMTP 服务。
  - 通过 schema-backed oRPC 暴露账号、连接测试、文件夹、同步、读信和发信能力。
  - 设置页增加邮箱账号配置面板。
  - 邮箱首页接入真实账号、文件夹、邮件摘要、正文读取和纯文本发信。
  - 补充 focused unit/render tests。
- Out of scope:
  - 不做 OAuth2 授权流程。
  - 不做完整离线邮件库、后台常驻同步或本地全文索引。
  - 不做服务商自动发现。
  - 初始竖切不渲染 HTML 邮件正文，不做附件下载/预览。
  - 不引入 Exchange/EWS、Gmail API、Graph API 或自定义后端邮件协议。

## 2026-05-12 Phase: Original Reader Modes And Attachments

### Context

- 用户要求优化右侧邮件详情渲染，支持完整邮件渲染和附件下载逻辑。
- 用户明确要求邮件内容是“展示”，不是清洗后再展示。
- 当前右侧 Reader 需要支持阅读模式切换：原文模式展示邮件 HTML，文本模式展示解析出的纯文本。
- 用户进一步要求用 Switch 控件来做阅读模式切换。
- 附件下载遇到旧缓存缺 `filePath` 时应按需重新从 IMAP 拉取该邮件并补齐附件缓存，而不是只报 `Mail attachment file is not cached`。
- 2026-05-13 复查垃圾箱渲染问题：移动邮件到垃圾箱后，目标文件夹计数会变化，但如果垃圾箱此前已同步，UI 会继续信任旧缓存，导致切进垃圾箱后读不到新移入邮件的可渲染详情。
- 2026-05-13 再次复查垃圾箱 HTML 渲染问题：`body_html` 是后加缓存列，旧数据库完成迁移后仍保留原有 `mail_sync_states`，所以垃圾箱这类已同步过的文件夹可能继续返回缺少 HTML 的历史缓存。

### Scope

- In scope:
  - IMAP 解析阶段保留原始 HTML 正文，同时保留纯文本搜索和预览。
  - IMAP 解析阶段把附件内容保存到主进程附件缓存，并在附件元数据里记录可下载路径。
  - 附件下载在旧缓存缺文件路径时按需重新拉取邮件并补齐附件缓存。
  - 移动邮件后把目标文件夹标为待同步，避免垃圾箱/收件箱继续复用旧缓存。
  - 增加数据库迁移，清掉旧同步状态，让已有文件夹在 HTML 缓存格式变更后重新从 IMAP 同步。
  - 新增 schema-backed IPC/action，按 `messageId + attachmentId` 弹出保存对话框并复制缓存文件。
  - 优化右侧 Reader：用 Switch 支持原文/文本阅读模式切换；原文用 sandbox iframe 承载邮件 HTML，文本模式显示 `bodyText`；附件显示类型、大小和下载状态。
  - 补充 focused unit/render tests。
- Out of scope:
  - 不做附件预览、缩略图网格或内嵌编辑。
  - 不引入 Exchange/EWS、Gmail API、Graph API 或自定义后端邮件协议。

### Checklist

- [x] Add mail schemas for original HTML body and attachment download result.
- [x] Persist original HTML and attachment files in the main-process mail cache.
- [x] Add attachment download IPC/action logic.
- [x] Add old-cache attachment recache path when `filePath` is missing.
- [x] Mark message-move destination folders as unsynced so trash/inbox rendering refreshes from IMAP.
- [x] Clear existing folder sync states after the cached HTML body migration.
- [x] Add original/text reading mode Switch in `ReaderPanel`.
- [x] Add focused tests for original HTML reading mode and attachment download.
- [x] Run verification.

### Verification

- Commands to run:
  - `bun run check`
  - `bun run test -- src/tests/unit/mail-database.test.ts`
  - `bun run test -- src/tests/unit/mail-protocol.test.ts src/tests/unit/mailbox-page.test.tsx`
  - `bun run test -- src/tests/unit/mailbox-page.test.tsx -t "resyncs trash before rendering messages moved there locally"`
  - `bun run test -- src/tests/unit/mail-database.test.ts src/tests/unit/mailbox-page.test.tsx`
  - `bun run test -- src/tests/unit/mailbox-page.test.tsx`
  - `bun run test`
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src package.json bun.lock`
- Result:
  - `bun run check` passed.
  - `bun run test -- src/tests/unit/mail-database.test.ts` passed: 1 file, 1 test.
  - `bun run test -- src/tests/unit/mail-protocol.test.ts src/tests/unit/mailbox-page.test.tsx` passed: 2 files, 26 tests.
  - `bun run test -- src/tests/unit/mailbox-page.test.tsx -t "resyncs trash before rendering messages moved there locally"` reproduced the stale-cache failure before the fix, then passed after marking the destination folder unsynced.
  - `bun run test -- src/tests/unit/mail-database.test.ts src/tests/unit/mailbox-page.test.tsx` passed after the legacy `body_html` cache migration: 2 files, 14 tests.
  - `bun run test -- src/tests/unit/mailbox-page.test.tsx` passed after the Switch follow-up: 1 file, 12 tests.
  - `bun run test -- src/tests/unit/mailbox-page.test.tsx` passed after the trash rendering follow-up: 1 file, 13 tests.
  - `bun run test` passed after the legacy `body_html` cache migration: 16 files, 71 tests.
  - `rg` scan found no conflict markers or trailing whitespace in the checked paths.

### Status

- Current status: completed.

## Checklist

- [x] Add plan to `docs/plan/INDEX.md`
- [x] Add protocol dependencies
- [x] Implement mail account store and secret handling
- [x] Implement IMAP and SMTP host services
- [x] Add mail IPC schemas, handlers, router registration, and renderer action
- [x] Wire settings account configuration UI
- [x] Wire mailbox real data state and compose send
- [x] Add focused tests
- [x] Run verification

## Verification

- Commands to run:
  - `bun install`
  - `bun run check`
  - `bun run test`
  - `bun run package`
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src package.json bun.lock`
- Result:
  - `bun install` completed with no lockfile changes after dependencies were added. Bun printed its existing nested `overrides` warning.
  - `bun run check` passed.
  - `bun run test -- mail-account-store mail-protocol mailbox-page settings-page` passed: 4 files, 14 tests.
  - `bun run test` passed: 13 files, 40 tests.
  - `bun run package` passed.
  - `bun run test:e2e` passed: 1 test.
  - `rg` scan found no conflict markers or trailing whitespace in the checked paths.
  - Visual screenshots captured from the packaged Electron app:
    - `output/playwright/mail-protocol-empty.png`
    - `output/playwright/mail-protocol-settings.png`

## Status

- Current status: completed.
