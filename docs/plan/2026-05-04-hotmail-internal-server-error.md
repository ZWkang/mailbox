# Hotmail Receiving Account Import

## Context

- 用户反馈添加/测试 Hotmail 账号时总是出现 `Internal server error`。
- 用户提供了一组 Hotmail 凭据用于真实连通性验证；计划与源码不得记录密码。
- Microsoft 官方 Outlook.com 设置显示 IMAP/SMTP 需要 OAuth2/Modern Auth，且 POP/IMAP 可能默认关闭；本项目当前协议切片明确不包含 OAuth2。
- 用户确认当前产品阶段先做收信客户端，发信/SMTP 不再阻塞账号录入。
- 用户确认 Hotmail 账号录入改为文本批量导入：每行 `邮箱 / 密码 / clientId / refreshToken`，分隔符在 UI 中可配置，默认 `----`。
- 用户确认导入前要做真实验证，失败显示行号级脱敏 provider/protocol 错误，整批任意失败则不保存。

## Scope

- In scope:
  - 用脱敏输入复现账号测试链路中的 `Internal server error`。
  - 对比项目当前 IMAP/SMTP 配置与 Microsoft 官方 Outlook.com 配置。
  - 定位错误被包装成通用 `Internal server error` 的真实代码边界。
  - 在不新增静默 fallback、mock 成功或隐藏降级的前提下修复错误暴露。
  - 补充 focused regression coverage。
- Out of scope:
  - 不实现 OAuth2 登录流程。
  - 不保存或提交用户提供的密码。
  - 不引入 Exchange/EWS、Gmail API、Graph API 或自定义后端邮件协议。

## Checklist

- [x] 建立可重复的账号测试反馈 loop。
- [x] 复现真实错误并记录脱敏症状。
- [x] 给出 3-5 个可证伪假设并逐一验证。
- [x] 修复导致通用 `Internal server error` 的错误暴露问题。
- [x] 补充或更新回归测试。
- [x] 跑 focused 验证和内容级检查。

## Findings

- Hypothesis 1: Hotmail/Outlook.com 已禁用 Basic Auth，项目用密码走 IMAP/SMTP 登录会失败。Confirmed: IMAP 返回 `NO AUTHENTICATE failed`，SMTP 返回 `535 ... basic authentication is disabled`。
- Hypothesis 2: 用户提供的 refresh token 可以换出 IMAP access token。Confirmed: token endpoint 返回 IMAP/POP scope，IMAP XOAUTH2 能列出文件夹。
- Hypothesis 3: 同一个 refresh token 也能发信。Rejected: token endpoint 拒绝追加 `SMTP.Send` scope，SMTP XOAUTH2 返回 `535 5.7.3 Authentication unsuccessful`。
- Hypothesis 4: UI 中的 `Internal server error` 来自 oRPC 默认把普通 `Error` 包成 `INTERNAL_SERVER_ERROR`。Confirmed: mail handlers 直接抛普通错误，未转换为显式 oRPC 错误。

## Verification

- Commands to run:
  - `bun run test -- <focused tests>`
  - `bun run check -- --max-diagnostics=100`
  - `git diff --check`
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src package.json bun.lock`
- Result:
  - Real Basic Auth probe: IMAP failed with `NO AUTHENTICATE failed`; SMTP failed with `basic authentication is disabled`.
  - Real OAuth2 probe: refresh token exchanged for IMAP/POP scope; IMAP XOAUTH2 listed 8 folders; SMTP scope was not granted and SMTP XOAUTH2 failed.
  - `bun run test -- mail-protocol mail-handler-error settings-page`: passed, 3 files / 22 tests.
  - `bun run test`: passed, 15 files / 57 tests.
  - `bun run check -- --max-diagnostics=100`: passed.
  - `git diff --check`: passed.
  - `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan src package.json bun.lock`: no matches.

## Status

- Current status: diagnosis fixed and verified; Hotmail text import implemented and verified; imported-account runtime audit completed; folder-switch cache reads and default-width reader display fixed.

## Phase 10: Account Import Dialog Redesign

### Context

- 用户明确账号页本体应展示已保存账号列表并支持删除。
- Hotmail 文本导入不再常驻在账号页右侧，而是通过导入窗口打开。
- 导入窗口仍沿用现有 Hotmail Import Text contract：每行 `邮箱 / 密码 / clientId / refreshToken`，分隔符可配置。

### Scope

- In scope:
  - 设置页账号区域改为已保存 **Mailbox Account** 列表管理页。
  - 新增应用内导入弹窗，包含分隔符、批量文本、脱敏解析预览和整批导入状态。
  - 列表行支持删除已保存账号，并在删除前弹出确认。
  - 补充 **Import Candidate** 术语，区分预览中的待导入账号和已保存 **Mailbox Account**。
  - 清理旧手动表单 / 高级 JSON 账号配置的可见入口和未使用残留。
- Out of scope:
  - 不恢复通用 IMAP/SMTP 手动账号表单。
  - 不创建新的 Electron BrowserWindow。
  - 不新增流式逐行验证 IPC；导入时仍显示整批验证状态。
  - 不伪造逐行网络验证成功或静默保存部分成功结果。

### Checklist

- [x] Add dialog primitive and Hotmail import dialog.
- [x] Replace account workspace with saved-account list management.
- [x] Add delete confirmation flow for saved accounts.
- [x] Add local import preview without displaying provider credentials.
- [x] Update domain docs, i18n, and focused tests.
- [x] Run focused and static verification.

### Verification

- `bun run test -- settings-page`: passed, 1 file / 8 tests.
- `bun run test`: passed, 16 files / 72 tests.
- `bun run check`: passed.
- `git diff --check`: passed.
- `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' CONTEXT.md docs/plan/2026-05-04-hotmail-internal-server-error.md src/features/settings src/components/ui/dialog.tsx src/localization/i18n.ts src/tests/unit/settings-page.test.tsx`: no matches.

## Phase 2: Hotmail Text Import

### Scope

- In scope:
  - 账号契约改成收信优先，SMTP 不再是保存/测试的必填边界。
  - 新增 Hotmail provider-aware credentials：保存密码、OAuth client id、OAuth refresh token，避免把 refresh token 塞进 IMAP password。
  - 新增 Hotmail 文本批量导入 IPC/action：UI 可配置分隔符，按行解析四段字段，自动补 `outlook.office365.com:993 TLS` IMAP 配置。
  - 导入保存前逐个用 refresh token 换 IMAP access token，并用 IMAP XOAUTH2 做真实验证；全部通过后一次事务写入。
  - 设置页账号录入改成文本导入体验，不再以 IMAP/SMTP 表单作为主路径。
  - 补充 focused unit/render tests。
- Out of scope:
  - 不设计发信/SMTP 账号模型。
  - 不做 OAuth 授权码登录流程。
  - 不引入 Exchange/EWS、Gmail API、Graph API 或自定义后端邮件协议。
  - 不保存导入分隔符为账号属性。

### Checklist

- [x] Update schema contracts for receiving-first accounts and Hotmail import.
- [x] Add SQLite migration and provider-aware credential storage.
- [x] Add Hotmail import parsing, OAuth token exchange, IMAP XOAUTH2 validation, and transaction save.
- [x] Replace settings account entry UI with configurable text batch import.
- [x] Update mailbox/settings copy for receiving-client phase.
- [x] Add focused tests and run final verification.

### Verification

- `bun run check -- --max-diagnostics=100`: passed.
- `bun run test`: passed, 15 files / 51 tests.
- `bun run package`: passed.
- `bun run test:e2e`: passed, 1 test.
- `git diff --check`: passed.
- `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' AGENTS.md CONTEXT.md docs/architecture/project-map.md docs/plan src package.json bun.lock`: no matches.

## Phase 3: Imported Account Runtime Audit

### Scope

- In scope:
  - 检查导入账号后的真实 SQLite 状态，不输出邮箱、密码、client id 或 refresh token。
  - 验证导入后首页链路：`listAccounts` -> `listFolders` -> `syncFolder` -> `getMessage` -> `searchMessages`。
  - 检查正在运行的开发版 Electron 是否使用同一个 userData / SQLite 数据库。
  - 复跑 focused 与全量验证，确认导入后功能没有回归。
- Out of scope:
  - 不重新导入或展示用户真实账号文本。
  - 不绕过系统截图权限；Computer Use 权限未就绪时以数据库、日志和测试证据判断。

### Findings

- Local runtime state: dev Electron process uses `~/Library/Application Support/electron-shadcn Template/mailbox.sqlite`.
- Database shape: migration ids are `[1, 2]`; there is 1 Hotmail `xoauth2` account, 1 IMAP secret row, 1 OAuth credential row, 8 folders, 8 cached messages, 8 message bodies, 8 search documents, and 1 sync state.
- Runtime logs: 2026-05-04 main-process log has no mail/IMAP/OAuth warn or error lines.
- Source audit: imported Hotmail accounts keep `incomingAuth: "xoauth2"` and OAuth refresh credentials; later `listFolders` and `syncFolder` create IMAP clients through XOAUTH2 access-token refresh, not password auth.

### Verification

- `bun run test -- mail-protocol mail-account-store mailbox-page settings-page mail-handler-error`: passed, 5 files / 24 tests.
- `bun run check -- --max-diagnostics=100`: passed.
- `bun run test`: passed, 15 files / 51 tests.
- `bun run package`: passed.
- `bun run test:e2e`: passed, 1 test.
- `git diff --check`: passed.
- `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' AGENTS.md CONTEXT.md docs/architecture docs/plan src package.json bun.lock`: no matches.

## Phase 4: Folder Switch And Reader Fix

### Context

- 用户反馈导入账号后，切换文件夹会重复获取邮件。
- 用户反馈邮件正文无法展示；当前默认窗口宽度是 1160px，但阅读栏只在 `xl` 断点展示。

### Scope

- In scope:
  - 把文件夹切换改为读取 SQLite 已缓存邮件列表，不触发远端 IMAP `syncFolder`。
  - 保留手动刷新按钮作为显式远端同步入口。
  - 在默认 Electron 窗口宽度下展示阅读栏。
  - 补充 renderer 和 protocol focused regression tests。
- Out of scope:
  - 不新增后台自动同步策略。
  - 不引入轮询、隐藏重试或静默降级。

### Checklist

- [x] Add cached folder message IPC/action contract.
- [x] Wire folder selection to cached reads and refresh button to explicit sync.
- [x] Make reader pane visible at the default desktop window width.
- [x] Add focused tests for no resync on folder switch and reader/body visibility.
- [x] Run focused and final verification.

### Verification

- `bun run test -- mailbox-page mail-protocol`: passed, 2 files / 13 tests.
- `bun run check -- --max-diagnostics=100`: passed.
- `bun run test`: passed, 15 files / 54 tests.
- `bun run package`: passed.
- `bun run test:e2e`: passed, 1 test.
- `git diff --check`: passed.
- `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' AGENTS.md CONTEXT.md docs/architecture docs/plan src package.json bun.lock`: no matches.

## Phase 5: Sync Runtime Diagnosis

### Context

- 用户反馈同步一直下不来邮件。
- 当前开发版 Electron 主进程启动于 2026-05-04 21:35:45，但缓存读取 IPC 在 22:14 之后才加入；renderer 热更新可能已经调用新 action，主进程仍是旧 router。
- SQLite 证据显示同步实际完成过：`mail_sync_states.last_synced_at = 2026-05-04T14:41:10.587Z`，INBOX 缓存 8 封邮件和 8 条正文。

### Scope

- In scope:
  - 区分同步未触发、远端 IMAP 失败、落库成功但 UI 未展示、主进程过期四类情况。
  - 重启当前 dev Electron，让主进程 IPC/router 与 renderer 代码一致。
  - 复查 SQLite 缓存与同步状态。
- Out of scope:
  - 不在未确认的情况下重新向 Microsoft 发送 refresh token 做额外手动 OAuth/IMAP 探测。
  - 不新增静默 fallback 或伪造同步成功。

### Checklist

- [x] Inspect running Electron process age versus changed IPC/main files.
- [x] Inspect local SQLite account/folder/message/sync-state counts.
- [x] Restart dev Electron so main-process IPC includes `listCachedMessages`.
- [x] Re-check runtime state after restart.

### Findings

- Correct cause: stale dev Electron main process. It was launched at 21:35:45, before the 22:14 main-process IPC/router changes. Renderer changes can hot-reload, but Electron main/router changes require restart.
- Sync itself was not failing in SQLite evidence: `INBOX` has 8 cached messages and 8 bodies; `mail_sync_states.last_synced_at` advanced to `2026-05-04T14:41:10.587Z`.
- Remote folder metadata currently reports `INBOX.total_count = 8`; other listed folders report 0. The current cached result matches the folder count visible through the app's stored folder metadata.

### Verification

- Restarted `bun run start`; new Electron main PID started at 2026-05-04 22:42:04.
- `logs/main.log`: app initialized successfully after restart, with proxy disabled.
- SQLite re-check: 1 account, 8 folders, 8 INBOX messages, 8 message bodies, sync state highest UID 89 / UIDVALIDITY 14.
- `git diff --check`: passed.

## Phase 6: Plaintext SQLite Secrets

### Context

- 用户明确要求去掉 Electron `safeStorage`，账号密码、OAuth client id 和 refresh token 明文存入 SQLite。
- 目标是避免 macOS Keychain 弹窗和 `safeStorage.decryptString` 这一层。

### Scope

- In scope:
  - 把主进程账号 secret codec 改成明文直通，不 import 或调用 Electron `safeStorage`。
  - 让 Hotmail 重新导入同一个邮箱时覆盖同一条账号记录，便于把旧 safeStorage 密文替换为明文。
  - 更新单测，明确 raw persisted state 会包含明文 secret，但 public account output 不返回 secret。
  - 重启 dev Electron，使主进程加载明文 codec。
- Out of scope:
  - 不做 safeStorage -> 明文的自动迁移，因为那仍然需要调用 `safeStorage.decryptString`。
  - 不新增隐藏 fallback；旧密文账号在未重新导入前会按明文读取并显式失败。

### Checklist

- [x] Replace Electron safeStorage codec with plaintext codec.
- [x] Update main-process wiring to use plaintext codec.
- [x] Allow same Hotmail import identity to update existing account secrets.
- [x] Update focused regression tests.
- [x] Run focused, full, static, and package verification.
- [x] Restart dev Electron after main-process change.

### Verification

- `rg -n "safeStorage|ElectronSafeStorageSecretCodec" src`: no matches.
- `bun run test -- mail-account-store mail-protocol`: passed, 2 files / 15 tests.
- `bun run test`: passed, 15 files / 56 tests.
- `bun run check -- --max-diagnostics=100`: passed.
- `bun run package`: passed.
- `git diff --check`: passed.
- Dev Electron restarted; current main PID 72832 started at 2026-05-04 22:56:56 and log shows app initialized successfully.

## Phase 7: Folder First-Sync Repair

### Context

- 用户反馈导入账号后，各个文件夹的内容同步逻辑和实际展示仍然有问题。
- 当前真实 SQLite 状态显示 8 个文件夹，但只有 INBOX 有 `mail_sync_states` 和邮件缓存；其它文件夹只有 folder 元数据。
- Phase 4 为了避免“切换文件夹就重新远端获取”，把文件夹切换改成只读本地缓存；这缺少“从未同步过的文件夹首次打开应同步一次”的状态分支。
- `syncFolder` 遇到空 mailbox 会直接返回 `[]`，没有写入 sync state，导致空文件夹也无法被标记为已同步。

### Scope

- In scope:
  - 把 folder 是否已经同步纳入 IPC contract。
  - listFolders 返回远端 folder 元数据时补齐本地 sync state。
  - 首次打开 `hasSynced=false` 的文件夹时自动同步一次，不依赖 folder status 计数。
  - 空文件夹显式同步后也写入 sync state，避免永远停留在未同步状态。
  - 补充 renderer 和 protocol 回归测试。
- Out of scope:
  - 不新增后台轮询、隐藏重试或全量自动同步所有文件夹。
  - 不把每次文件夹切换恢复为远端同步。

### Checklist

- [x] Add folder sync-state contract and hydration.
- [x] Write sync state for empty folder syncs.
- [x] Trigger first sync only for never-synced folders.
- [x] Add focused regression tests.
- [x] Run focused and final verification.

### Verification

- SQLite repro: 8 folders exist; only INBOX had `mail_sync_states` and cached messages before this phase.
- `bun run test -- mailbox-page mail-protocol`: passed, 2 files / 15 tests.
- `bun run check -- --max-diagnostics=100`: passed.
- `bun run test`: passed, 15 files / 58 tests.
- `bun run package`: passed.
- `git diff --check`: passed.
- `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan/2026-05-04-hotmail-internal-server-error.md src/ipc/mail/schemas.ts src/main/host/mail-account-store.ts src/main/host/mail-protocol.ts src/features/mailbox/ui/mailbox-page.tsx src/tests/unit/mailbox-page.test.tsx src/tests/unit/mail-protocol.test.ts`: no matches.
- Dev Electron restarted; current main PID 92081 started at 2026-05-04 23:15:40 and renderer is at `http://localhost:5173/`.

## Phase 8: Open Message Marks Read

### Context

- 用户反馈点开邮件后不会更新为已读，并询问已读是否是 SMTP 协议支持。
- 已读/未读属于 IMAP message flags，已读对应 `\Seen`；SMTP 只负责发信，不管理邮箱文件夹状态。
- 当前 `getMessage` 只读取正文和本地缓存，不写远端 IMAP flag，也不更新 SQLite 的 `unread`、`flags_json` 或 folder `unread_count`。

### Scope

- In scope:
  - 新增 mark-read IPC/action contract。
  - 打开未读邮件时通过 IMAP `messageFlagsAdd(..., ["\\Seen"], { uid: true })` 写远端状态。
  - 远端成功后更新 SQLite 缓存与 folder unread count。
  - UI 打开邮件后同步更新当前列表、搜索列表和左侧 folder 未读数。
  - 补充 protocol 与 renderer 回归测试。
- Out of scope:
  - 不用 SMTP 处理已读/未读。
  - 不新增静默本地-only fallback；远端 flag 更新失败应显式暴露。

### Checklist

- [x] Add mark-read IPC/action and service method.
- [x] Persist read state in SQLite after IMAP `\Seen` succeeds.
- [x] Update mailbox UI state after opening unread mail.
- [x] Add focused regression tests.
- [x] Run focused and final verification.

### Verification

- `bun run test -- mailbox-page mail-protocol`: passed, 2 files / 16 tests.
- `bun run check -- --max-diagnostics=100`: passed.
- `bun run test`: passed, 15 files / 59 tests.
- `bun run package`: passed.
- `git diff --check`: passed.
- `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan/2026-05-04-hotmail-internal-server-error.md src/actions/mail.ts src/ipc/mail src/main/host/mail-account-store.ts src/main/host/mail-protocol.ts src/features/mailbox/ui/mailbox-page.tsx src/tests/unit/mailbox-page.test.tsx src/tests/unit/mail-protocol.test.ts`: no matches.
- Dev Electron restarted; current main PID 8359 started at 2026-05-04 23:27:50 and renderer is at `http://localhost:5173/`.

## Phase 9: Message Trash And Delete Actions

### Context

- 用户要求右击邮件支持移动到垃圾箱。
- 用户随后要求垃圾箱邮件支持右键移回收件箱。
- 用户进一步要求支持删除邮件，但删除前必须二次确认。
- 用户反馈移动邮件是一个过程，点击后需要有显式移动中动效，避免界面看起来像报错或卡住。
- 当前 UI 只展示收件箱和垃圾箱；IMAP 仍是文件夹、移动、删除和已读状态的 source of truth。

### Scope

- In scope:
  - 新增移动到垃圾箱和删除邮件 IPC/action contract。
  - 移动到垃圾箱使用 IMAP `MOVE` 到远端 Trash folder，成功后移除当前本地 message id，并更新 SQLite 文件夹计数投影。
  - 垃圾箱移回收件箱同样使用 IMAP `MOVE` 到远端 Inbox folder，成功后移除当前本地 message id，并更新 SQLite 文件夹计数投影。
  - 删除使用 IMAP `messageDelete`，成功后移除本地缓存和搜索索引，并更新 SQLite 文件夹计数投影。
  - 邮件列表右键菜单按文件夹类型提供移动到垃圾箱、移到收件箱和删除入口；删除入口先弹二次确认。
  - 移动/删除过程中在邮件行内显示 pending 状态和 spinner；选中邮件开始移动时阅读栏回到空态。
  - 补充 protocol 与 renderer focused 回归测试。
- Out of scope:
  - 不引入后台自动同步、轮询或隐藏重试。
  - 不把移动后的邮件伪造写入垃圾箱缓存，因为移动后的目标 UID 需要以后续 Trash 同步为准。
  - 不把删除做成本地-only 操作；远端失败必须显式暴露。

### Checklist

- [x] Add message trash/delete IPC and action contracts.
- [x] Implement IMAP move/delete service methods and SQLite cache projection updates.
- [x] Add right-click message menu with delete confirmation.
- [x] Add row-level pending animation for move/delete actions.
- [x] Add trash-to-inbox right-click action.
- [x] Add focused regression tests.
- [x] Run focused and static verification.

### Verification

- `bun run test -- mail-protocol mailbox-page`: passed, 2 files / 26 tests.
- `bun run check -- --max-diagnostics=100`: passed.
- `bun run test`: passed, 15 files / 69 tests.
- `git diff --check`: passed.
- `rg -n '[[:blank:]]$|^<<<<<<<|^=======$|^>>>>>>>' docs/plan/2026-05-04-hotmail-internal-server-error.md package.json bun.lock src/actions/mail.ts src/ipc/mail src/main/host/mail-protocol.ts src/features/mailbox/ui src/localization/i18n.ts src/tests/unit/mailbox-page.test.tsx src/tests/unit/mail-protocol.test.ts src/types.d.ts`: no matches.
- Follow-up pending-state check: `bun run test -- mailbox-page` passed, 1 file / 11 tests; `bun run check -- --max-diagnostics=100` passed.
