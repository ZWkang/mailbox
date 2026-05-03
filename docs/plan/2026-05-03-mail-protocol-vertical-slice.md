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
  - 不渲染未清洗 HTML 邮件正文，不做附件下载/预览。
  - 不引入 Exchange/EWS、Gmail API、Graph API 或自定义后端邮件协议。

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
