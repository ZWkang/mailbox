# Electron Host Capabilities Migration

## Context

- What prompted this work: 从 `craft-agents-oss/apps/electron/src/main` 和 `src/preload` 迁移适合邮箱客户端的 Electron 宿主能力。
- Relevant paths: `src/main.ts`, `src/preload.ts`, `src/main/host/`, `src/ipc/`, `src/actions/`, `docs/architecture/`

## Scope

- In scope: 窗口管理、窗口状态、主进程设置存储、持久日志、通知和未读 badge、power manager、附件缩略图协议、network proxy、`mailbox://` deep link、preload 安全收口、原生菜单、架构文档更新。
- Out of scope: Settings 页面、`mailto:` 注册、agent/browser/CDP、远端 WS routing、chunked session transfer、agent shell environment。

## Checklist

- [x] Add host plan to `docs/plan/INDEX.md`
- [x] Implement `src/main/host/*` host modules
- [x] Move preload to a narrow `contextBridge` API
- [x] Wire typed IPC capabilities and renderer actions
- [x] Add native menu and `mailbox://` deep link handling
- [x] Update architecture docs
- [x] Add focused unit tests
- [x] Run verification

## Verification

- Commands to run:
  - `bun install --lockfile-only`
  - `bun run check`
  - `bun run test`
  - `bun run package`
  - `bun run test:e2e`
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan docs/architecture src package.json bun.lock`
- Result:
  - `bun install --lockfile-only` completed and updated `bun.lock` for direct `undici` usage.
  - `bun run check` passed.
  - `bun run test` passed: 10 files, 30 tests.
  - `bun run package` passed.
  - `bun run test:e2e` passed: 1 test.
  - `rg` scan found no conflict markers or trailing whitespace in the checked paths.
  - `bun run test src/tests/unit/window-manager.test.ts` failed before the close-handler fix with `TypeError: Object has been destroyed`, then passed after capturing `webContents.id` before `closed`.
  - `bun run check -- --max-diagnostics=100` passed after the close-handler fix.
  - `bun run test` passed after the close-handler fix: 14 files, 47 tests.
  - `bun run package` passed after the close-handler fix.
  - `git diff --check` passed after the close-handler fix.
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src package.json bun.lock` found no matches after the close-handler fix.

## Status

- Current status: Implemented and verified.
- Notes: Host settings are stored under Electron `userData`; missing settings files use explicit defaults, while malformed settings files fail schema/JSON parsing instead of being silently reset.
- Notes: ORPC still uses MessagePort, but main/preload now own the port handoff. The renderer triggers startup through `window.mailboxHost.startORPCServer()` and receives only the client port from preload.
- Notes: Fixed a packaged-app close-time crash where the `closed` BrowserWindow event read `window.webContents.id` after Electron had already destroyed `webContents`; the manager now captures the id before registering cleanup.
