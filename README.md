# Mailbox

Mailbox 是一个基于 Electron Forge、Vite 和 React 的桌面邮箱收信客户端。当前阶段优先覆盖 Hotmail/Outlook.com 收信账号导入、IMAP 同步、邮件阅读、搜索和本地账号存储。

## 界面快照

![Mailbox 账号设置界面快照](images/mailbox-snapshot.png)

这张快照展示当前账号设置界面：左侧保留桌面应用设置导航，右侧聚焦 Hotmail 收信账号管理。用户可以从这里导入账号文本，应用会在保存前完成真实验证；账号配置保存在本机，密码等凭据由主进程侧处理，不回显到界面。

## 技术栈

- Electron Forge + Vite 负责桌面应用启动、打包和 renderer 开发服务。
- React 19、TanStack Router、Tailwind CSS 和 shadcn/ui 负责渲染层。
- oRPC + Zod 负责 renderer 与主进程之间的类型化 IPC 契约。
- IMAPFlow、mailparser 和本地 SQLite 存储负责收信、解析和缓存邮件数据。

## 本地开发

安装依赖：

```bash
bun install
```

启动开发环境：

```bash
bun run start
```

常用检查：

```bash
bun run check
bun run test
bun run test:e2e
```

## 项目结构

- `src/main/host/`: Electron 主进程侧能力，包括窗口、账号存储、邮件协议、日志、代理、通知和附件缓存。
- `src/ipc/`: IPC schema、handler 和路由。
- `src/actions/`: renderer 调用 IPC 的 action 封装。
- `src/features/mailbox/`: 邮箱首页、邮件列表、阅读面板和同步状态。
- `src/features/settings/`: 设置页、账号导入和账号管理界面。
- `docs/architecture/`: 项目结构、feature-first、type-first 和 UI 色彩系统约束。
- `docs/plan/`: 非平凡实现和排查任务的计划文档。

## 打包

```bash
bun run package
bun run make
```

`bun run publish` 只在明确需要发布时运行。

## License

MIT
