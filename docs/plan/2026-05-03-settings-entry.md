# Settings Entry

## Context

- 用户要求在邮箱首页左侧底栏增加设置入口，可以前往设置页面。
- 当前 Electron host settings 的 schema、IPC、action 已存在，但本次只实现入口和空设置页，不接读写表单。
- Follow-up bugfix:
  - 设置页侧栏里的条目应该是可点击的页面入口，而不是静态展示块。
  - 邮箱账号注册流程需要重新设计，按账号身份、IMAP 收信、SMTP 发信组织，而不是直接暴露一整张平铺表单。
- Relevant paths:
  - `src/features/mailbox/ui/mailbox-page.tsx`
  - `src/features/settings/ui/settings-page.tsx`
  - `src/routes/settings.tsx`
  - `src/localization/i18n.ts`
  - `src/tests/unit/`

## Scope

- In scope:
  - 在邮箱左侧底栏新增设置入口。
  - 新增 `/settings` 路由和空设置页基础左右分栏。
  - 在设置页左侧栏顶部提供返回应用入口。
  - 补充中英 i18n 文案和 focused unit tests。
  - 将设置页侧栏改为可点击的本地页面导航。
  - 重构邮箱账号注册区域为流程化配置界面，并保留真实 IMAP + SMTP 保存/测试/删除动作。
- Out of scope:
  - 不接 host settings 读写。
  - 不新增通知、代理、电源等设置表单。
  - 不改 IPC/schema 或原生 macOS Settings 菜单行为。
  - 不手改 `src/routeTree.gen.ts`。

## Checklist

- [x] Inspect current mailbox sidebar and routing shape
- [x] Add settings route and feature page shell
- [x] Add mailbox sidebar footer entry
- [x] Add Chinese/English i18n keys
- [x] Add focused unit tests
- [x] Run verification
- [x] Make settings sidebar entries clickable page switches
- [x] Redesign mail account registration flow
- [x] Re-run focused settings verification

## Verification

- Commands to run:
  - `bun run check`
  - `bun run test -- mailbox-page settings-page`
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src`
- Result:
  - `bun run check` passed.
  - `bun run test -- mailbox-page settings-page` passed: 2 files, 8 tests.
  - `rg` scan found no conflict markers or trailing whitespace in `docs/plan` and `src`.
  - Follow-up `bun run check` passed.
  - Follow-up `bun run test -- settings-page` passed: 1 file, 5 tests.
  - Follow-up conflict-marker and trailing-whitespace scan returned no matches.
  - `bun run package` passed.
  - Electron screenshot verification passed for `output/playwright/settings-registration-redesign.png` and `output/playwright/settings-sidebar-overview.png`.
  - Electron DOM check confirmed the selected sidebar button changes when switching between Settings and Mail Accounts.

## Status

- Current status: completed.
