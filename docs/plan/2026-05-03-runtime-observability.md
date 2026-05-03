# Runtime Observability Baseline

## Context

- What prompted this work: 借鉴 CodePilot 的 runtime-log / Doctor 基础设施，为 mailbox 先搭建主进程运行时可观测性。
- Relevant paths: `src/ipc/observability/`, `src/actions/observability.ts`, `src/main.ts`, `src/tests/unit/runtime-log.test.ts`

## Scope

- In scope: 主进程 `console.error` / `console.warn` 捕获、显式 runtime event 记录、内存环形日志、oRPC 读取/清空/导出能力、单元测试。
- Out of scope: 独立诊断中心 UI、renderer 侧错误采集、持久化数据库表、IMAP/SMTP 账号诊断探针。

## Checklist

- [x] Inspect current IPC and Electron startup structure
- [x] Implement runtime log buffer and capture hook
- [x] Add observability IPC handlers, schemas, and renderer actions
- [x] Add focused unit coverage
- [x] Run verification

## Verification

- Commands to run:
  - `bun run test`
  - `bun run check`
  - `rg -n "<<<<<<<|>>>>>>>|\\s$" docs/plan src/ipc src/actions src/main.ts`
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src/ipc src/actions src/main.ts`
- Result:
  - `bun run test`: passed, 4 files / 12 tests.
  - `bun run check`: passed.
  - Exact requested `rg "\\s$"` command matched documented command strings inside plan files.
  - Precise conflict-marker/trailing-whitespace scan returned no matches.

## Status

- Current status: Complete.
- Notes: 第一版只覆盖 Electron 主进程 runtime；导出文件落到 `app.getPath("userData")/observability/`，不自动打开、不上传。
