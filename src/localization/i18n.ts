import i18n from "i18next";
import { initReactI18next } from "react-i18next";

i18n.use(initReactI18next).init({
  fallbackLng: "zh-CN",
  lng: "zh-CN",
  resources: {
    "zh-CN": {
      translation: {
        appName: "邮箱",
        documentation: "文档",
        madeBy: "由 LuanRoger 制作",
        preferences: {
          dark: "深色模式",
          language: "语言",
          light: "浅色模式",
          switchLanguageTo: "切换为 {{language}}",
          switchThemeTo: "切换为{{theme}}",
          theme: "主题",
        },
        settings: {
          backToApp: "返回应用",
          description: "管理本机邮箱客户端的页面入口和账号配置。",
          general: {
            description: "配置邮箱客户端的基础行为和本机能力。",
            localStore: "本机存储",
            localStoreDescription:
              "账号配置保存在本机，密码由主进程加密存储，不会回显到界面。",
            localStoreValue: "已启用",
            mailSection: "邮箱",
            manage: "管理",
            protocol: "邮件协议",
            protocolDescription:
              "当前阶段按 IMAP 收信组织账号、同步和阅读能力。",
            protocolValue: "IMAP 收信",
            title: "常规",
          },
          mailAccounts: {
            accountCount: "{{count}} 个账号",
            accounts: "账号",
            addAccount: "添加邮箱账号",
            advancedJson: "高级 JSON 配置",
            backToForm: "返回表单",
            configurationDescription:
              "粘贴 Hotmail 账号文本，验证通过后写入本机加密存储。",
            connections: "连接配置",
            connectionsDescription:
              "对照填写收信和发信服务器，保存和测试会使用同一套账号 schema。",
            delete: "删除账号",
            deleted: "账号已删除。",
            deleting: "正在删除账号…",
            description:
              "导入 Hotmail 收信账号。密码和 OAuth 凭据只写入本机主进程加密存储，不会回显到界面。",
            displayName: "显示名称",
            emailAddress: "邮箱地址",
            empty: "还没有邮箱账号。",
            editAccount: "编辑邮箱账号",
            formMode: "表单",
            host: "服务器",
            identity: "账号身份",
            identityDescription: "填写收件人看到的名称和邮箱地址。",
            imap: "IMAP 收信",
            imapDescription: "用于列文件夹、同步邮件摘要和读取正文。",
            hotmailImport: "Hotmail 文本导入",
            hotmailImportDescription:
              "每行按分隔符解析为邮箱、密码、clientId 和 refreshToken；应用会自动补 Hotmail IMAP 收信配置。",
            importAccounts: "导入账号",
            imported: "已导入 {{count}} 个账号。",
            importing: "正在验证并导入账号…",
            importDelimiter: "分隔符",
            importLines: "账号文本",
            importPlaceholder:
              "email@hotmail.com----password----client-id----refresh-token",
            importText: "批量导入",
            importTextDescription:
              "一行一个账号，空行会忽略。任意一行解析或验证失败，整批不会保存。",
            importValidationNote:
              "导入前会逐个换取 Hotmail IMAP access token 并连接邮箱；失败会显示行号和脱敏后的真实错误。",
            jsonDescription:
              "编辑严格 JSON 配置；保存和测试时会使用同一套账号 schema 校验。",
            jsonMode: "JSON",
            loading: "正在读取账号…",
            newAccount: "添加",
            password: "密码 / App password",
            passwordPlaceholder: "留空则保留已保存密码",
            passwordPlaceholderNew: "新账号必须填写密码",
            passwordPlaceholderSaved: "留空则保留已保存密码",
            port: "端口",
            save: "保存账号",
            saved: "账号已保存。",
            saving: "正在保存账号…",
            secure: "连接时直接使用 TLS",
            smtp: "SMTP 发信",
            smtpDescription: "用于连接测试和发送纯文本邮件。",
            test: "测试连接",
            testPassed: "IMAP 收信连接测试已通过。",
            testing: "正在测试 IMAP 收信连接…",
            title: "邮箱账号",
            username: "用户名",
          },
          title: "设置",
        },
        mailbox: {
          actions: {
            archive: "归档",
            delete: "删除",
            deletingMessage: "删除中…",
            markRead: "标记已读",
            moveToInbox: "移到收件箱",
            moveToTrash: "移到垃圾箱",
            movingToInbox: "移动中…",
            movingToTrash: "移动中…",
            reply: "回复",
            sync: "同步",
          },
          attachmentFile: "文件",
          attachments: "附件",
          compose: "撰写",
          composeBody: "正文",
          composeBodyPlaceholder: "写下邮件正文。当前布局不发送真实邮件。",
          composeMode: "本地草稿",
          composeSubjectPlaceholder: "主题",
          composeToPlaceholder: "name@example.com",
          confirmDeleteMessage:
            "确认删除这封邮件？这个操作会从当前文件夹永久删除邮件。",
          date: "时间",
          demo: {
            message1: {
              body1:
                "基础布局已经按多邮箱工作台来组织：统一入口负责日常处理，账号分组负责回到具体邮箱和文件夹。",
              body2:
                "右侧阅读栏需要承载真实邮件头部、正文和附件，所以示例内容保留了足够的信息密度。",
              body3:
                "这些数据是 feature 内部的显式 demo data，不代表 IMAP 同步已经接入。",
              preview:
                "我们整理了一版适合桌面邮箱收信客户端的三栏结构，重点是多账号导航、阅读预览和本地搜索。",
              subject: "基础布局评审笔记",
            },
            message2: {
              body1:
                "周末行程已经确认。我把需要回复的事项先标星，方便晚些时候统一处理。",
              body2:
                "如果你需要查看个人邮箱里的历史邮件，可以从左侧个人账号下钻到收件箱或归档。",
              preview:
                "周末行程已经确认，个人邮箱里的待处理项可以先用星标入口集中查看。",
              subject: "周末安排确认",
            },
            message3: {
              body1:
                "同步日志显示工作账号正在检查远端文件夹列表。当前页面只展示 UI 状态，不执行真实同步。",
              body2:
                "后续接入 IMAP 时，这里应该由显式状态机展示同步中、失败和完成状态。",
              preview:
                "工作账号同步状态已在侧栏轻量展示，真实同步逻辑后续接入 IMAP 后再实现。",
              subject: "账号同步状态摘要",
            },
            message4: {
              body1: "这封邮件用于验证星标视图和个人账号收件箱的基础选择状态。",
              body2:
                "阅读栏在宽屏展示，窄窗口保留账号导航和邮件列表，避免内容挤压。",
              preview:
                "用于验证星标视图、个人账号收件箱和阅读栏的基本布局表现。",
              subject: "设计反馈",
            },
          },
          demoDataNotice: "演示数据",
          downloadAttachment: "下载附件",
          emptyAccountsDescription:
            "先在设置里导入 Hotmail 收信账号，然后回到邮箱首页同步真实邮件。",
          emptyAccountsTitle: "还没有邮箱账号",
          emptyFolder: "这个文件夹没有可显示的邮件。",
          emptyReader: "选择一封邮件查看内容。",
          emptySearch: "没有匹配的本地已同步邮件。",
          accountSummary: {
            allAccounts: "全部邮箱",
            allAccountsDetail:
              "{{accountCount}} 个账号 · {{unreadCount}} 封未读",
          },
          folders: {
            archive: "归档",
            drafts: "草稿",
            inbox: "收件箱",
            sent: "已发送",
            trash: "垃圾箱",
          },
          from: "发件人",
          messageCount: "{{count}} 封邮件",
          messageCountWithUnread: "{{count}} 封邮件 · {{unreadCount}} 封未读",
          messageMenu: "邮件操作",
          loadingFolders: "正在读取文件夹…",
          loadingMessage: "正在读取邮件…",
          localSearchCount: "{{count}} 条本地结果",
          mailList: "邮件列表",
          noAccountSelected: "未选择账号",
          openAccountSettings: "配置邮箱账号",
          readerModes: {
            label: "阅读模式",
            source: "原文",
            sourceBody: "邮件原文正文",
            switchToSource: "切换原文阅读模式",
            text: "文本",
          },
          search: "搜索邮件",
          searchPlaceholder: "搜索 {{scope}}",
          searchResults: "搜索结果",
          sections: {
            accounts: "邮箱账号",
            folders: "文件夹",
            unified: "统一入口",
          },
          sendingMessage: "正在发送邮件…",
          sentMessage: "邮件已发送。",
          sentWithAppendFailure:
            "邮件已通过 SMTP 发送，但写入已发送文件夹失败：{{error}}",
          smartViews: {
            inbox: "收件箱",
            starred: "星标",
            unread: "未读",
          },
          subject: "主题",
          syncWaiting: "等待同步",
          syncing: "正在同步邮件…",
          title: "邮箱",
          to: "收件人",
          unnamedAttachment: "未命名附件",
        },
        titleHomePage: "邮箱",
        titleSecondPage: "第二页",
      },
    },
    en: {
      translation: {
        appName: "Mailbox",
        documentation: "Documentation",
        madeBy: "Made by LuanRoger",
        preferences: {
          dark: "Dark mode",
          language: "Language",
          light: "Light mode",
          switchLanguageTo: "Switch to {{language}}",
          switchThemeTo: "Switch to {{theme}}",
          theme: "Theme",
        },
        settings: {
          backToApp: "Back to app",
          description: "Manage local mailbox pages and account configuration.",
          general: {
            description:
              "Configure baseline behavior and local capabilities for the mail client.",
            localStore: "Local storage",
            localStoreDescription:
              "Account configuration stays on this device. Passwords are encrypted in the main process and are never echoed to the UI.",
            localStoreValue: "Enabled",
            mailSection: "Mail",
            manage: "Manage",
            protocol: "Mail protocol",
            protocolDescription:
              "Accounts, sync, and reading are currently organized around IMAP receiving.",
            protocolValue: "IMAP receiving",
            title: "General",
          },
          mailAccounts: {
            accountCount: "{{count}} accounts",
            accounts: "Accounts",
            addAccount: "Add mail account",
            advancedJson: "Advanced JSON configuration",
            backToForm: "Back to form",
            configurationDescription:
              "Paste Hotmail account text. Validated accounts are stored encrypted on this device.",
            connections: "Connection settings",
            connectionsDescription:
              "Fill receiving and sending server settings side by side. Save and test use the same account schema.",
            delete: "Delete account",
            deleted: "Account deleted.",
            deleting: "Deleting account...",
            description:
              "Import Hotmail receiving accounts. Passwords and OAuth credentials are encrypted in the local main process store and are never echoed to the UI.",
            displayName: "Display name",
            emailAddress: "Email address",
            empty: "No mail accounts yet.",
            editAccount: "Edit mail account",
            formMode: "Form",
            host: "Server",
            identity: "Identity",
            identityDescription:
              "Set the name recipients see and the email address for this account.",
            imap: "IMAP receiving",
            imapDescription:
              "Lists folders, syncs message summaries, and reads message bodies.",
            hotmailImport: "Hotmail text import",
            hotmailImportDescription:
              "Each line is parsed as email, password, clientId, and refreshToken. The app fills Hotmail IMAP receiving settings automatically.",
            importAccounts: "Import accounts",
            imported: "Imported {{count}} accounts.",
            importing: "Validating and importing accounts...",
            importDelimiter: "Delimiter",
            importLines: "Account text",
            importPlaceholder:
              "email@hotmail.com----password----client-id----refresh-token",
            importText: "Batch import",
            importTextDescription:
              "Use one account per line. Blank lines are ignored. If any line fails parsing or validation, no account is saved.",
            importValidationNote:
              "Before saving, the app exchanges each Hotmail refresh token for an IMAP access token and connects to the mailbox. Failures show line numbers and sanitized provider errors.",
            jsonDescription:
              "Edit strict JSON configuration. Save and test use the same account schema.",
            jsonMode: "JSON",
            loading: "Loading accounts...",
            newAccount: "Add",
            password: "Password / App password",
            passwordPlaceholder: "Leave blank to keep the saved password",
            passwordPlaceholderNew: "Password is required for a new account",
            passwordPlaceholderSaved: "Leave blank to keep the saved password",
            port: "Port",
            save: "Save account",
            saved: "Account saved.",
            saving: "Saving account...",
            secure: "Use TLS immediately on connect",
            smtp: "SMTP sending",
            smtpDescription:
              "Used for connection tests and sending plain-text mail.",
            test: "Test connection",
            testPassed: "IMAP receiving connection test passed.",
            testing: "Testing IMAP receiving connection...",
            title: "Mail accounts",
            username: "Username",
          },
          title: "Settings",
        },
        mailbox: {
          actions: {
            archive: "Archive",
            delete: "Delete",
            deletingMessage: "Deleting...",
            markRead: "Mark read",
            moveToInbox: "Move to Inbox",
            moveToTrash: "Move to Trash",
            movingToInbox: "Moving...",
            movingToTrash: "Moving...",
            reply: "Reply",
            sync: "Sync",
          },
          attachmentFile: "File",
          attachments: "Attachments",
          compose: "Compose",
          composeBody: "Body",
          composeBodyPlaceholder:
            "Write the message body. This layout does not send real mail.",
          composeMode: "Local draft",
          composeSubjectPlaceholder: "Subject",
          composeToPlaceholder: "name@example.com",
          confirmDeleteMessage:
            "Delete this message? This permanently deletes it from the current folder.",
          date: "Date",
          demo: {
            message1: {
              body1:
                "The base layout is organized as a multi-account mail workspace: unified views handle daily triage, while account groups return to each mailbox and folder.",
              body2:
                "The reader needs to support real message headers, body content, and attachments, so the demo keeps enough information density.",
              body3:
                "This data is explicit feature-local demo data. It does not imply that IMAP sync is connected.",
              preview:
                "A desktop receiving client layout focused on multi-account navigation, reading preview, and local search.",
              subject: "Base layout review notes",
            },
            message2: {
              body1:
                "The weekend plan is confirmed. I starred the items that need a reply so they can be handled together later.",
              body2:
                "To inspect older personal mail, drill into the personal account inbox or archive from the sidebar.",
              preview:
                "The weekend plan is confirmed; starred personal items can be reviewed from the unified Starred view.",
              subject: "Weekend plan confirmation",
            },
            message3: {
              body1:
                "The sync log shows the work account checking remote folders. This page only displays UI state and does not run real sync.",
              body2:
                "When IMAP is connected later, this area should render syncing, failed, and completed states from an explicit state machine.",
              preview:
                "The work account sync state is shown lightly in the sidebar; real sync will be added with IMAP later.",
              subject: "Account sync status summary",
            },
            message4: {
              body1:
                "This message verifies the starred view and personal inbox selection state.",
              body2:
                "The reader is shown on wide screens. Narrow windows keep account navigation and the message list to avoid cramped content.",
              preview:
                "Used to verify the starred view, personal inbox, and reader layout.",
              subject: "Design feedback",
            },
          },
          demoDataNotice: "Demo data",
          downloadAttachment: "Download attachment",
          emptyAccountsDescription:
            "Import a Hotmail receiving account in Settings, then return to the mailbox to sync real mail.",
          emptyAccountsTitle: "No mail accounts yet",
          emptyFolder: "This folder has no visible messages.",
          emptyReader: "Select a message to read it.",
          emptySearch: "No matching locally synced messages.",
          accountSummary: {
            allAccounts: "All inboxes",
            allAccountsDetail:
              "{{accountCount}} accounts · {{unreadCount}} unread",
          },
          folders: {
            archive: "Archive",
            drafts: "Drafts",
            inbox: "Inbox",
            sent: "Sent",
            trash: "Trash",
          },
          from: "From",
          messageCount: "{{count}} messages",
          messageCountWithUnread: "{{count}} messages · {{unreadCount}} unread",
          messageMenu: "Message actions",
          loadingFolders: "Loading folders...",
          loadingMessage: "Loading message...",
          localSearchCount: "{{count}} local results",
          mailList: "Message list",
          noAccountSelected: "No account selected",
          openAccountSettings: "Configure mail accounts",
          readerModes: {
            label: "Reading mode",
            source: "Original",
            sourceBody: "Original message body",
            switchToSource: "Toggle original reading mode",
            text: "Text",
          },
          search: "Search mail",
          searchPlaceholder: "Search {{scope}}",
          searchResults: "Search results",
          sections: {
            accounts: "Mail accounts",
            folders: "Folders",
            unified: "Unified views",
          },
          sendingMessage: "Sending mail...",
          sentMessage: "Message sent.",
          sentWithAppendFailure:
            "Message was sent through SMTP, but appending to Sent failed: {{error}}",
          smartViews: {
            inbox: "Inbox",
            starred: "Starred",
            unread: "Unread",
          },
          subject: "Subject",
          syncWaiting: "Waiting to sync",
          syncing: "Syncing mail...",
          title: "Mailbox",
          to: "To",
          unnamedAttachment: "Unnamed attachment",
        },
        titleHomePage: "Mailbox",
        titleSecondPage: "Second Page",
      },
    },
  },
});
