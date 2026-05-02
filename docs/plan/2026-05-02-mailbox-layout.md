# Mailbox Layout

## Context

- 用户要求实现邮箱客户端基础布局，项目后续需要支持多个邮箱账号。
- 当前 `/` 仍是 Electron shadcn 模板首页，尚未有真实邮箱工作台。
- Relevant paths:
  - `src/routes/index.tsx`
  - `src/features/mailbox/`
  - `src/localization/i18n.ts`
  - `src/localization/langs.ts`
  - `src/tests/unit/`
  - `src/tests/e2e/example.test.ts`

## Scope

- In scope:
  - 将 `/` 替换为邮箱工作台首页。
  - 增加 feature-first 的 `src/features/mailbox`。
  - 使用显式 demo data 展示多账号、文件夹、邮件列表、阅读栏和撰写栏。
  - 接入中英 i18n，默认中文。
  - 更新首页相关单测和 E2E 断言。
- Out of scope:
  - 不接 IMAP/SMTP。
  - 不新增账号登录、真实同步、真实搜索、真实发信或真实邮件操作。
  - 不手改 `src/routeTree.gen.ts`。

## Checklist

- [x] Inspect current state
- [x] Implement mailbox feature layout
- [x] Wire `/` route to mailbox feature
- [x] Add Chinese/English i18n defaults
- [x] Update unit and E2E tests
- [x] Verify the result

## Verification

- Commands to run:
  - `npm run check`
  - `npm run test`
  - `npm run start`
  - `npx playwright screenshot --browser chromium --viewport-size=1440,900 http://localhost:5173 /tmp/mailbox-layout-1440.png`
  - `npx playwright screenshot --browser chromium --viewport-size=900,700 http://localhost:5173 /tmp/mailbox-layout-900.png`
- Result:
  - `npm run check` passed.
  - `npm run test` passed.
  - Electron Forge dev environment started and exposed the renderer at `http://localhost:5173/`.
  - 1440px screenshot confirmed the three-column mailbox layout.
  - 900px screenshot confirmed the reader column collapses for narrower windows.

## Status

- Current status: completed.
- Notes: Layout uses feature-local demo data only; no real mail protocol behavior is implied.
