# Plan Index

本目录保存当前计划面。开始新任务前先读这里，再打开相关计划文件。

## Current Plans

- `2026-05-02-mailbox-layout.md`: 实现多邮箱客户端基础布局，替换模板首页并接入中英 i18n。
- `2026-05-02-radix-color-system.md`: 将 UI 样式规范和全局 token 收敛到 Radix UI Colors。
- `2026-05-02-workflow-port.md`: 从 `gpt-images/my-app` 迁移适合当前 Electron 项目的计划文档、Agent workflow 和 feature-first 模块设计规则。
- `2026-05-03-electron-host-capabilities.md`: 迁移 Electron 宿主能力，包括窗口、preload、菜单、通知、设置存储、proxy、deep link 和附件缩略图基础设施。
- `2026-05-03-mail-protocol-vertical-slice.md`: 接入 SMTP + IMAP 的端到端竖切，包括账号配置、连接测试、收件箱同步、读信和发信。
- `2026-05-03-runtime-observability.md`: 搭建主进程 runtime log、oRPC 读取/清空/导出和单元测试基线。
- `2026-05-03-settings-entry.md`: 在邮箱左侧底栏增加设置入口，并新增空设置页基础分栏。
- `2026-05-03-account-system-sqlite.md`: 将账号、邮件缓存和本地搜索收敛到 SQLite + Drizzle，并重构账号配置 UI。
- `2026-05-04-hotmail-internal-server-error.md`: Hotmail 错误暴露诊断，以及文本批量导入收信账号实现。

## Archive

暂无归档计划。

## Current Reading Order

1. 读本索引。
2. 读受影响范围对应的当前计划。
3. 只有当前计划缺少历史细节时，再读 `archive/` 下的旧碎片。
